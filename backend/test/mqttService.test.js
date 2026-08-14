const test = require('node:test');
const assert = require('node:assert/strict');

const { _test: mqttHelpers } = require('../src/services/mqttService');
const { _test: userHelpers } = require('../src/controllers/userController');
const { _test: pushsaferHelpers } = require('../src/services/pushsaferService');

test('chuẩn hóa telemetry dùng chiều cao bể 15 cm', () => {
  const result = mqttHelpers.normalizeTelemetry({
    temp: 28,
    hum: 65,
    dhtValid: 1,
    soil: 55,
    soilRaw: 2700,
    soilValid: 1,
    water: 6,
    light: 2048,
    pump: 0,
    auto: 1,
    runtime: 12,
  });

  assert.equal(mqttHelpers.TANK_HEIGHT_CM, 15);
  assert.equal(result.waterLevel, 9);
  assert.equal(result.waterPercent, 60);
  assert.equal(result.lowWater, false);
  assert.equal(result.autoMode, true);
  assert.equal(result.soilSensorValid, true);
  assert.equal(result.dhtSensorValid, true);
});

test('mất echo siêu âm khóa bơm theo fail-safe', () => {
  const result = mqttHelpers.normalizeTelemetry({
    temp: 28,
    hum: 65,
    dhtValid: 0,
    soil: 30,
    soilRaw: 4095,
    soilValid: 0,
    water: 999,
    waterValid: 0,
    light: 0,
    pump: 0,
    auto: 1,
    runtime: 0,
  });

  assert.equal(result.waterSensorValid, false);
  assert.equal(result.waterLevel, 0);
  assert.equal(result.waterPercent, 0);
  assert.equal(result.lowWater, true);
  assert.equal(result.soilSensorValid, false);
  assert.equal(result.dhtSensorValid, false);
});

test('chỉ cho phép command pump/auto với trạng thái ON/OFF', () => {
  assert.deepEqual(mqttHelpers.validateCommand('PUMP', 'on'), { device: 'pump', status: 'ON' });
  assert.throws(() => mqttHelpers.validateCommand('buzzer', 'ON'), /Device/);
  assert.throws(() => mqttHelpers.validateCommand('pump', 'TOGGLE'), /Status/);
});

test('response đăng nhập không được chứa password hash', () => {
  const safeUser = userHelpers.sanitizeUser({
    _id: 'user-id',
    username: 'demo',
    password: '$2b$10$secret-hash',
    otpCode: '123456',
    otpExpires: new Date(),
  });

  assert.equal(safeUser.username, 'demo');
  assert.equal(safeUser.password, undefined);
  assert.equal(safeUser.otpCode, undefined);
  assert.equal(safeUser.otpExpires, undefined);
});

test('backend luôn kiểm tra độ dài mật khẩu', () => {
  assert.equal(userHelpers.isStrongEnoughPassword('12345'), false);
  assert.equal(userHelpers.isStrongEnoughPassword('123456'), true);
  assert.equal(userHelpers.isNonEmptyString({ $ne: null }), false);
  assert.equal(userHelpers.isNonEmptyString(' demo '), true);
});

test('Pushsafer chỉ được xem là thành công khi có status 1', () => {
  assert.equal(pushsaferHelpers.isDeliveredResponse({ status: 1 }), true);
  assert.equal(
    pushsaferHelpers.isDeliveredResponse('{"reason":"BadDeviceToken"}{"status":1,"success":"message transmitted"}'),
    true,
  );
  assert.equal(pushsaferHelpers.isDeliveredResponse('{"reason":"invalid key"}'), false);
});
