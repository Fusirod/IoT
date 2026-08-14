const crypto = require('crypto');
const mqtt = require('mqtt');
const SensorData = require('../models/SensorDataModel');
const ActionLog = require('../models/ActionLogModel');
const alertController = require('../controllers/alertController');

const TANK_HEIGHT_CM = Number(process.env.TANK_HEIGHT_CM) || 15;
const WATER_LOW_CM = Number(process.env.WATER_LOW_CM) || 4;
const PERSIST_INTERVAL_MS = Number(process.env.DB_PERSIST_INTERVAL_MS) || 5 * 60 * 1000;
const DEVICE_ONLINE_WINDOW_MS = Number(process.env.DEVICE_ONLINE_WINDOW_MS) || 10 * 1000;
const VALID_DEVICES = new Set(['pump', 'auto']);
const VALID_STATUSES = new Set(['ON', 'OFF']);

let mqttClient = null;
let latestSnapshot = null;
let lastPersistedAt = 0;
let previousRuntime = null;
let pendingRuntimeDelta = 0;
let previousStates = null;
const commandResults = new Map();
const commandWaiters = new Map();
const pendingCommands = new Map();

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const toFiniteNumber = (value, fieldName) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    throw new TypeError(`Telemetry field '${fieldName}' không hợp lệ`);
  }
  return numeric;
};

const asBoolean = (value) => value === true || value === 1 || value === '1';

const normalizeTelemetry = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('Telemetry phải là một JSON object');
  }

  const temperature = toFiniteNumber(data.temp, 'temp');
  const humidity = toFiniteNumber(data.hum, 'hum');
  const soilMoisture = clamp(toFiniteNumber(data.soil, 'soil'), 0, 100);
  const soilRaw = clamp(toFiniteNumber(data.soilRaw ?? 0, 'soilRaw'), 0, 4095);
  const waterDistance = toFiniteNumber(data.water, 'water');
  const lightLevel = clamp(toFiniteNumber(data.light ?? 0, 'light'), 0, 4095);
  const pumpRuntime = Math.max(0, toFiniteNumber(data.runtime ?? 0, 'runtime'));

  if (temperature < -10 || temperature > 60 || humidity < 0 || humidity > 100) {
    throw new RangeError('Telemetry nhiệt độ/độ ẩm nằm ngoài miền hợp lệ');
  }

  const explicitWaterValidity = data.waterValid === undefined ? null : asBoolean(data.waterValid);
  const waterSensorValid = explicitWaterValidity === null
    ? waterDistance >= 0 && waterDistance <= TANK_HEIGHT_CM + 5
    : explicitWaterValidity;

  const calculatedLevel = clamp(TANK_HEIGHT_CM - waterDistance, 0, TANK_HEIGHT_CM);
  const waterLevel = waterSensorValid
    ? clamp(Number.isFinite(Number(data.waterLevel)) ? Number(data.waterLevel) : calculatedLevel, 0, TANK_HEIGHT_CM)
    : 0;
  const waterPercent = waterSensorValid
    ? clamp(
        Number.isFinite(Number(data.waterPercent))
          ? Math.round(Number(data.waterPercent))
          : Math.round((waterLevel / TANK_HEIGHT_CM) * 100),
        0,
        100,
      )
    : 0;

  return {
    temperature,
    humidity,
    dhtSensorValid: data.dhtValid === undefined ? true : asBoolean(data.dhtValid),
    soilMoisture,
    soilRaw,
    soilSensorValid: data.soilValid === undefined ? true : asBoolean(data.soilValid),
    waterDistance,
    waterLevel,
    waterPercent,
    waterSensorValid,
    lowWater: !waterSensorValid || data.lowWater === undefined
      ? !waterSensorValid || waterLevel < WATER_LOW_CM
      : asBoolean(data.lowWater),
    lightLevel,
    lightPercent: clamp(
      Number.isFinite(Number(data.lightPercent))
        ? Math.round(Number(data.lightPercent))
        : Math.round((lightLevel / 4095) * 100),
      0,
      100,
    ),
    ledState: asBoolean(data.led),
    pumpState: asBoolean(data.pump),
    autoMode: data.auto === undefined ? true : asBoolean(data.auto),
    pumpRuntime,
    commandId: typeof data.commandId === 'string' ? data.commandId.slice(0, 64) : '',
    commandAccepted: data.commandId ? asBoolean(data.commandAccepted) : null,
    commandReason: typeof data.commandReason === 'string' ? data.commandReason.slice(0, 120) : '',
  };
};

const validateCommand = (device, status) => {
  const normalizedDevice = typeof device === 'string' ? device.toLowerCase() : '';
  const normalizedStatus = typeof status === 'string' ? status.toUpperCase() : '';

  if (!VALID_DEVICES.has(normalizedDevice)) {
    throw new TypeError("Device chỉ nhận 'pump' hoặc 'auto'");
  }
  if (!VALID_STATUSES.has(normalizedStatus)) {
    throw new TypeError("Status chỉ nhận 'ON' hoặc 'OFF'");
  }

  return { device: normalizedDevice, status: normalizedStatus };
};

const logStateChanges = async (snapshot) => {
  const states = {
    pump: snapshot.pumpState ? 'ON' : 'OFF',
    auto: snapshot.autoMode ? 'ON' : 'OFF',
    led: snapshot.ledState ? 'ON' : 'OFF',
  };

  if (!previousStates) {
    previousStates = states;
    return;
  }

  const changes = Object.entries(states)
    .filter(([device, value]) => previousStates[device] !== value)
    .map(([device, value]) => ({
      type: 'state_change',
      device,
      value,
      source: device === 'pump' && snapshot.autoMode ? 'automation' : 'telemetry',
    }));

  previousStates = states;
  if (changes.length > 0) {
    await ActionLog.insertMany(changes);
  }
};

const processTelemetry = async (payload) => {
  const normalized = normalizeTelemetry(JSON.parse(payload));
  const now = Date.now();

  const runtimeDelta = previousRuntime === null
    ? 0
    : normalized.pumpRuntime >= previousRuntime
      ? normalized.pumpRuntime - previousRuntime
      : normalized.pumpRuntime;
  previousRuntime = normalized.pumpRuntime;
  pendingRuntimeDelta += runtimeDelta;

  latestSnapshot = {
    ...normalized,
    receivedAt: new Date(now).toISOString(),
    deviceOnline: true,
  };

  const stateChanged = !previousStates
    || previousStates.pump !== (normalized.pumpState ? 'ON' : 'OFF')
    || previousStates.auto !== (normalized.autoMode ? 'ON' : 'OFF')
    || previousStates.led !== (normalized.ledState ? 'ON' : 'OFF');
  await logStateChanges(normalized);

  if (normalized.commandId) {
    const pendingCommand = pendingCommands.get(normalized.commandId);
    const ack = {
      commandId: normalized.commandId,
      accepted: normalized.commandAccepted,
      reason: normalized.commandReason,
    };
    commandResults.set(normalized.commandId, ack);
    setTimeout(() => commandResults.delete(normalized.commandId), 60 * 1000).unref();
    const waiter = commandWaiters.get(normalized.commandId);
    if (waiter) {
      waiter(ack);
      commandWaiters.delete(normalized.commandId);
    }

    await ActionLog.create({
      type: 'command_ack',
      device: pendingCommand?.device
        || (normalized.commandReason.includes('pump') || normalized.commandReason.includes('water') ? 'pump' : 'auto'),
      value: normalized.commandAccepted ? 'ACK' : 'REJECTED',
      source: 'esp32',
      commandId: normalized.commandId,
      accepted: normalized.commandAccepted,
      reason: normalized.commandReason,
    });
    pendingCommands.delete(normalized.commandId);
  }

  void alertController.checkAndSendAlert(normalized);

  const shouldPersist = lastPersistedAt === 0
    || now - lastPersistedAt >= PERSIST_INTERVAL_MS
    || stateChanged
    || Boolean(normalized.commandId);

  if (shouldPersist) {
    await SensorData.create({
      ...normalized,
      pumpRuntimeDelta: pendingRuntimeDelta,
    });
    pendingRuntimeDelta = 0;
    lastPersistedAt = now;
    console.log('Đã lưu snapshot cảm biến vào MongoDB');
  }
};

const connectMQTT = () => {
  if (!process.env.MQTT_HOST || !process.env.MQTT_TOPIC_DATA || !process.env.MQTT_TOPIC_CONTROL) {
    console.error('Thiếu cấu hình MQTT trong .env — bỏ qua kết nối MQTT');
    return null;
  }

  console.log(`MQTT đang kết nối tới ${process.env.MQTT_HOST}...`);
  const client = mqtt.connect(process.env.MQTT_HOST, {
    username: process.env.MQTT_USER,
    password: process.env.MQTT_PASS,
    reconnectPeriod: 5000,
  });
  mqttClient = client;

  client.on('error', (err) => console.error('MQTT lỗi kết nối:', err.message));
  client.on('close', () => console.warn('MQTT mất kết nối, sẽ tự thử lại...'));
  client.on('connect', () => {
    console.log(`MQTT kết nối đến ${process.env.MQTT_HOST}`);
    client.subscribe(process.env.MQTT_TOPIC_DATA, { qos: 1 }, (err) => {
      if (err) console.error('Không thể subscribe topic telemetry:', err.message);
      else console.log(`Subscribed đến topic: ${process.env.MQTT_TOPIC_DATA}`);
    });
  });
  client.on('message', (topic, message) => {
    if (topic !== process.env.MQTT_TOPIC_DATA) return;
    processTelemetry(message.toString()).catch((err) => {
      console.error('Lỗi khi xử lý tin nhắn MQTT:', err.message);
    });
  });

  return client;
};

const sendCommand = async (device, status, source = 'web') => {
  const command = validateCommand(device, status);
  if (!mqttClient?.connected) {
    const error = new Error('MQTT chưa kết nối; lệnh chưa được gửi tới ESP32');
    error.code = 'MQTT_OFFLINE';
    throw error;
  }

  const commandId = crypto.randomUUID();
  const payload = JSON.stringify({ ...command, commandId });
  pendingCommands.set(commandId, command);
  setTimeout(() => pendingCommands.delete(commandId), 60 * 1000).unref();

  try {
    await new Promise((resolve, reject) => {
      mqttClient.publish(process.env.MQTT_TOPIC_CONTROL, payload, { qos: 1 }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  } catch (err) {
    pendingCommands.delete(commandId);
    throw err;
  }

  await ActionLog.create({
    type: 'command_sent',
    device: command.device,
    value: command.status,
    source,
    commandId,
  });

  console.log(`[MQTT] Đã gửi ${command.device} -> ${command.status} (${commandId})`);
  return { ...command, commandId };
};

const getLatestSnapshot = () => {
  if (!latestSnapshot) return null;
  const receivedAtMs = new Date(latestSnapshot.receivedAt).getTime();
  return {
    ...latestSnapshot,
    deviceOnline: Date.now() - receivedAtMs <= DEVICE_ONLINE_WINDOW_MS,
  };
};

const waitForCommandAck = (commandId, timeoutMs = 5000) => {
  const existing = commandResults.get(commandId);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      commandWaiters.delete(commandId);
      resolve(null);
    }, timeoutMs);

    commandWaiters.set(commandId, (result) => {
      clearTimeout(timeout);
      resolve(result);
    });
  });
};

module.exports = {
  connectMQTT,
  sendCommand,
  waitForCommandAck,
  getLatestSnapshot,
  _test: {
    normalizeTelemetry,
    validateCommand,
    TANK_HEIGHT_CM,
    WATER_LOW_CM,
  },
};
