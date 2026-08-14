#include "secrets.h"
#include <Arduino.h>
#include <DHTesp.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>

// ========================= CAU HINH MANG =========================
// Cau hinh Wi-Fi/MQTT nam trong include/secrets.h (bi Git ignore).
// Tao moi tu include/secrets.example.h neu chuyen project sang may khac.

// ========================= KHAI BAO CHAN =========================
constexpr uint8_t BUTTON_PIN = 18; // nut chuyen mode, noi GPIO18 - GND
constexpr uint8_t LED_PIN = 19;    // den ho tro anh sang
constexpr uint8_t BUZZER_PIN = 22;
constexpr uint8_t RELAY_PIN = 27; // relay may bom

// GPIO34/35 la chan input-only nen chi dung cho cam bien analog.
// DHT11 can chan hai chieu -> dung GPIO17 (giong code test truoc).
constexpr uint8_t DHT_PIN = 17;
constexpr uint8_t LIGHT_PIN = 34;      // quang tro (analog)
constexpr uint8_t SOIL_PIN = 35;       // do am dat (analog)
constexpr uint8_t SOIL_POWER_PIN = 25; // cap nguon ngan cho cau chia ap cam bien dat 2 chan
constexpr uint8_t ULTRASONIC_TRIG_PIN = 14;
constexpr uint8_t ULTRASONIC_ECHO_PIN = 13;

// Doi true/false neu module relay hoac buzzer dung muc kich nguoc lai.
constexpr bool RELAY_ACTIVE_LOW = false;
constexpr bool BUZZER_ACTIVE_HIGH = false;
constexpr bool LED_ACTIVE_HIGH = true;

// ========================= NGUONG DIEU KHIEN =========================
constexpr int SOIL_START_PERCENT = 40; // dat kho hon 40% -> bat dau tuoi
constexpr int SOIL_STOP_PERCENT = 70;  // tuoi den khi dat dat 70%
constexpr float TEMP_HOT_C = 35.0F;    // qua nong -> tuoi mat 5s
constexpr uint32_t COOL_PUMP_MS = 5000;
constexpr uint32_t COOL_COOLDOWN_MS = 60000; // nghi toi thieu giua 2 lan tuoi mat

constexpr float TANK_HEIGHT_CM = 7.5F; // muc nuoc = 7.5cm - khoang cach sieu am do duoc
constexpr float WATER_LOW_CM = 4.0F;   // muc nuoc thap hon 4cm -> khoa bom + canh bao

// Cau chia ap thuc te: GPIO25 -> dau do -> GPIO35 -> 10k -> GND.
// Vi vay ADC tang khi dat uot. Cac moc duoc hieu chinh tu phep do tren mach that.
constexpr int SOIL_RAW_DRY = 0;
constexpr int SOIL_RAW_WET = 500;
constexpr int SOIL_RAW_MIN_VALID = 0;
constexpr int SOIL_RAW_MAX_VALID = 4090;
constexpr int SOIL_STABLE_DELTA_RAW = 200;

// Nguong toi de bat den (ADC 0-4095), chinh theo module quang tro thuc te.
// Neu module cua ban doc GIAM khi troi toi thi doi DARK_READS_HIGHER = false.
constexpr int LIGHT_DARK_RAW = 2500;
constexpr int LIGHT_HYSTERESIS_RAW = 250;
constexpr bool DARK_READS_HIGHER = true;

constexpr uint32_t SENSOR_INTERVAL_MS = 2000;      // chu ky doc + publish
constexpr uint32_t MAX_PUMP_CONTINUOUS_MS = 60000; // bao ve bom: chay lien tuc toi da 60s
constexpr uint32_t ULTRASONIC_TIMEOUT_US = 30000;
constexpr uint32_t BUTTON_DEBOUNCE_MS = 50;
constexpr uint8_t BUTTON_ACTIVE_LEVEL = LOW; // button noi GPIO18 - GND

// ========================= TRANG THAI =========================
DHTesp dht;
WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);

bool autoMode = true; // mac dinh Mode 1: Automation
bool pumpOn = false;
bool wateringActive = false; // dang trong phien tuoi theo do am dat (hysteresis 40 -> 70)
bool lowWater = true;        // fail-safe luc khoi dong: chua do duoc nuoc thi chua cho bom chay
bool waterSensorValid = false;
bool dhtSensorValid = false;
bool ledOn = false;

float lastTemp = NAN;
float lastHum = NAN;
int soilPercent = 0;
int soilRaw = 0;
int soilCandidateRaw = -1;
bool soilSensorValid = false;
int lightRaw = 0;
int lightPercent = 0;
float waterDistanceCm = NAN;
float waterLevelCm = 0.0F;
int waterPercent = 0;
uint8_t consecutiveWaterFailures = 0;

uint32_t coolingUntilMs = 0;      // dang tuoi mat den thoi diem nay
uint32_t coolCooldownUntilMs = 0; // chua duoc tuoi mat lai truoc thoi diem nay
uint32_t pumpOnSinceMs = 0;
uint32_t totalRuntimeSec = 0; // tong thoi gian bom tu luc khoi dong

uint32_t lastSensorMs = 0;
uint32_t lastMqttRetryMs = 0;
uint32_t lastWifiRetryMs = 0;
uint32_t buzzerOffAtMs = 0;
uint32_t lastLowWaterBeepMs = 0;
uint32_t lastButtonChangeMs = 0;
int lastButtonState = HIGH;   // muc doc duoc gan nhat (co the dang nhieu)
int stableButtonState = HIGH; // muc da giu on dinh >=200ms (muc tin cay)
bool forcePublish = false;
char lastCommandId[48] = "";
bool lastCommandAccepted = false;
char lastCommandReason[80] = "";

bool timeReached(uint32_t now, uint32_t target) { return target != 0 && (int32_t)(now - target) >= 0; }

// ========================= THIET BI CHAP HANH =========================
void setRelay(bool turnOn) {
  const uint8_t activeLevel = RELAY_ACTIVE_LOW ? LOW : HIGH;
  digitalWrite(RELAY_PIN, turnOn ? activeLevel : !activeLevel);
}

void setBuzzer(bool turnOn) {
  const uint8_t activeLevel = BUZZER_ACTIVE_HIGH ? HIGH : LOW;
  digitalWrite(BUZZER_PIN, turnOn ? activeLevel : !activeLevel);
}

void setLed(bool turnOn) {
  const uint8_t activeLevel = LED_ACTIVE_HIGH ? HIGH : LOW;
  digitalWrite(LED_PIN, turnOn ? activeLevel : !activeLevel);
}

void beep(uint32_t durationMs) {
  setBuzzer(true);
  buzzerOffAtMs = millis() + durationMs;
}

uint32_t currentRuntimeSec() {
  uint32_t sec = totalRuntimeSec;
  if (pumpOn) { sec += (millis() - pumpOnSinceMs) / 1000; }
  return sec;
}

void setPump(bool turnOn) {
  if (turnOn == pumpOn) { return; }

  if (turnOn) {
    pumpOnSinceMs = millis();
  } else {
    totalRuntimeSec += (millis() - pumpOnSinceMs) / 1000;
  }

  pumpOn = turnOn;
  setRelay(pumpOn);
  forcePublish = true;
  Serial.printf("[PUMP] %s\n", pumpOn ? "BAT" : "TAT");
}

void setMode(bool enableAuto) {
  if (enableAuto == autoMode) { return; }

  autoMode = enableAuto;
  wateringActive = false;
  coolingUntilMs = 0;
  setPump(false); // doi mode luon dua bom ve trang thai tat cho an toan
  beep(150);      // moi lan chuyen mode coi bip 1 cai
  forcePublish = true;
  Serial.printf("[MODE] %s\n", autoMode ? "AUTOMATION" : "MANUAL");
}

void setCommandAck(const char *commandId, bool accepted, const char *reason) {
  snprintf(lastCommandId, sizeof(lastCommandId), "%s", commandId ? commandId : "");
  lastCommandAccepted = accepted;
  snprintf(lastCommandReason, sizeof(lastCommandReason), "%s", reason ? reason : "");
  forcePublish = true;
}

// ========================= DOC CAM BIEN =========================
float readDistanceCm() {
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(ULTRASONIC_TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);

  const uint32_t duration = pulseIn(ULTRASONIC_ECHO_PIN, HIGH, ULTRASONIC_TIMEOUT_US);

  if (duration == 0) { return NAN; }

  return duration * 0.0343F / 2.0F;
}

int soilRawToPercent(int raw) {
  int percent = (int)((float)(raw - SOIL_RAW_DRY) * 100.0F / (float)(SOIL_RAW_WET - SOIL_RAW_DRY));
  return constrain(percent, 0, 100);
}

int readAnalogMedian(uint8_t pin) {
  constexpr uint8_t SAMPLE_COUNT = 9;
  int samples[SAMPLE_COUNT];
  for (uint8_t i = 0; i < SAMPLE_COUNT; i++) {
    samples[i] = analogRead(pin);
    delayMicroseconds(250);
  }

  for (uint8_t i = 1; i < SAMPLE_COUNT; i++) {
    const int value = samples[i];
    int8_t j = i - 1;
    while (j >= 0 && samples[j] > value) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = value;
  }
  return samples[SAMPLE_COUNT / 2];
}

int readSoilRawMedian() {
  // Cam bien dat 2 chan la mot dien tro bien thien. GPIO25 chi cap nguon
  // trong luc do de giam dien phan/an mon dau do.
  digitalWrite(SOIL_POWER_PIN, HIGH);
  delay(15);
  const int raw = readAnalogMedian(SOIL_PIN);
  digitalWrite(SOIL_POWER_PIN, LOW);
  return raw;
}

void updateSoilReading() {
  soilRaw = readSoilRawMedian();
  const bool plausible = soilRaw >= SOIL_RAW_MIN_VALID && soilRaw <= SOIL_RAW_MAX_VALID;

  if (!plausible) {
    soilCandidateRaw = -1;
    soilSensorValid = false;
    soilPercent = 0; // khong giu lai phan tram cu khi tin hieu that su loi
    return;
  }

  // Voi cau chia ap cua dau do 2 chan, raw=0 la trang thai kho hop le.
  // Median 9 mau da loai gai nhieu; khong danh dau loi trong luc dat chuyen
  // tu uot sang kho, vi dieu do tung lam UI giu 100% cu kem "Loi cam bien".
  if (soilCandidateRaw < 0 || abs(soilRaw - soilCandidateRaw) > SOIL_STABLE_DELTA_RAW) {
    soilCandidateRaw = soilRaw;
  } else {
    soilCandidateRaw = (soilCandidateRaw * 3 + soilRaw) / 4;
  }
  soilSensorValid = true;
  soilPercent = soilRawToPercent(soilCandidateRaw);
}

void readSensors() {
  // DHTesp khong tat interrupt khi doc nen cam bien loi/chua cam
  // chi tra ve status khac ERROR_NONE, khong lam ESP32 reset.
  const TempAndHumidity th = dht.getTempAndHumidity();
  const bool dhtPlausible = dht.getStatus() == DHTesp::ERROR_NONE && th.temperature >= -5.0F &&
                            th.temperature <= 60.0F && th.humidity >= 1.0F && th.humidity <= 100.0F;
  const bool dhtStable = isnan(lastTemp) || isnan(lastHum) ||
                         (fabsf(th.temperature - lastTemp) <= 10.0F && fabsf(th.humidity - lastHum) <= 30.0F);
  dhtSensorValid = dhtPlausible && dhtStable;
  if (dhtSensorValid) {
    lastTemp = th.temperature;
    lastHum = th.humidity;
  }

  updateSoilReading();
  lightRaw = readAnalogMedian(LIGHT_PIN);
  const int lightRawPercent = constrain((int)roundf(lightRaw * 100.0F / 4095.0F), 0, 100);
  lightPercent = DARK_READS_HIGHER ? 100 - lightRawPercent : lightRawPercent;
  waterDistanceCm = readDistanceCm();

  waterSensorValid = !isnan(waterDistanceCm) && waterDistanceCm >= 0.0F && waterDistanceCm <= TANK_HEIGHT_CM + 5.0F;
  if (waterSensorValid) {
    consecutiveWaterFailures = 0;
    waterLevelCm = constrain(TANK_HEIGHT_CM - waterDistanceCm, 0.0F, TANK_HEIGHT_CM);
    waterPercent = constrain((int)roundf(waterLevelCm * 100.0F / TANK_HEIGHT_CM), 0, 100);
    lowWater = waterLevelCm < WATER_LOW_CM;
  } else {
    consecutiveWaterFailures++;
    if (consecutiveWaterFailures >= 3) {
      // Mat echo nhieu lan lien tiep co the la cam bien hong/tuot day.
      // Khoa bom thay vi tiep tuc dua tren gia tri cu.
      lowWater = true;
      waterLevelCm = 0.0F;
      waterPercent = 0;
    }
  }
}

// ========================= LOGIC DIEU KHIEN =========================
void applyControlRules() {
  const uint32_t now = millis();

  // Fail-safe: binh can nuoc -> khoa bom o moi che do + bip nhac dinh ky.
  // (Backend se gui mail + Pushsafer dua tren du lieu publish len.)
  if (lowWater) {
    setPump(false);
    wateringActive = false;
    coolingUntilMs = 0;
    if (now - lastLowWaterBeepMs > 10000) {
      beep(150);
      lastLowWaterBeepMs = now;
    }
    return;
  }

  // Bao ve bom: khong cho chay lien tuc qua gioi han.
  if (pumpOn && now - pumpOnSinceMs > MAX_PUMP_CONTINUOUS_MS) {
    Serial.println("[SAFE] Bom chay qua lau, tu dong tat");
    wateringActive = false;
    coolingUntilMs = 0;
    setPump(false);
    return;
  }

  if (!autoMode) {
    return; // Mode Manual: bom do lenh tu web quyet dinh
  }

  // Rule 1: do am dat < 40% -> tuoi den khi dat 70% (hysteresis).
  if (!soilSensorValid) {
    wateringActive = false;
  } else {
    if (soilPercent < SOIL_START_PERCENT) { wateringActive = true; }
    if (soilPercent >= SOIL_STOP_PERCENT) { wateringActive = false; }
  }

  // Rule 2: nhiet do > 35 do -> tuoi mat 5s (co thoi gian nghi giua 2 lan).
  if (!isnan(lastTemp) && lastTemp > TEMP_HOT_C && !wateringActive &&
      (coolCooldownUntilMs == 0 || timeReached(now, coolCooldownUntilMs))) {
    Serial.println("[AUTO] Qua nong, tuoi mat 5s");
    coolingUntilMs = now + COOL_PUMP_MS;
    coolCooldownUntilMs = now + COOL_PUMP_MS + COOL_COOLDOWN_MS;
  }

  const bool coolingActive = coolingUntilMs != 0 && !timeReached(now, coolingUntilMs);
  setPump(wateringActive || coolingActive);
}

void updateLightRule() {
  // Hai nguong khac nhau giup den khong chop khi ADC dao dong gan nguong.
  const int darkOnThreshold =
      DARK_READS_HIGHER ? LIGHT_DARK_RAW + LIGHT_HYSTERESIS_RAW : LIGHT_DARK_RAW - LIGHT_HYSTERESIS_RAW;
  const int brightOffThreshold =
      DARK_READS_HIGHER ? LIGHT_DARK_RAW - LIGHT_HYSTERESIS_RAW : LIGHT_DARK_RAW + LIGHT_HYSTERESIS_RAW;

  if (!ledOn) {
    if ((DARK_READS_HIGHER && lightRaw >= darkOnThreshold) || (!DARK_READS_HIGHER && lightRaw <= darkOnThreshold)) {
      ledOn = true;
    }
  } else if (
      (DARK_READS_HIGHER && lightRaw <= brightOffThreshold) || (!DARK_READS_HIGHER && lightRaw >= brightOffThreshold)
  ) {
    ledOn = false;
  }
  setLed(ledOn);
}

void updateTimedOutputs() {
  const uint32_t now = millis();

  if (timeReached(now, buzzerOffAtMs)) {
    setBuzzer(false);
    buzzerOffAtMs = 0;
  }

  if (timeReached(now, coolingUntilMs)) {
    coolingUntilMs = 0;
    if (autoMode && !wateringActive) { setPump(false); }
  }

  if (pumpOn && now - pumpOnSinceMs >= MAX_PUMP_CONTINUOUS_MS) {
    Serial.println("[SAFE] Bom chay qua lau, tu dong tat");
    wateringActive = false;
    coolingUntilMs = 0;
    setPump(false);
  }
}

void handleButton() {
  const int state = digitalRead(BUTTON_PIN);
  const uint32_t now = millis();

  // Chong nhieu: chi coi la 1 lan nhan khi muc moi giu on dinh du 50ms.
  // Gai nhieu ngan tren day (day long, EMI tu relay/bom) se bi bo qua.
  if (state != lastButtonState) {
    Serial.printf("[BUTTON] GPIO%u raw=%d\n", BUTTON_PIN, state);
    lastButtonChangeMs = now; // tin hieu vua doi, bat dau dem lai
    lastButtonState = state;
  } else if (state != stableButtonState && now - lastButtonChangeMs >= BUTTON_DEBOUNCE_MS) {
    stableButtonState = state;
    // Nut NHAN (noi GPIO18-GND): chi doi mode luc nhan xuong (LOW),
    // luc tha tay (HIGH) khong tinh — neu khong se doi 2 lan/1 cai nhan.
    if (state == BUTTON_ACTIVE_LEVEL) {
      Serial.println("[BUTTON] Nhan hop le, doi mode");
      setMode(!autoMode);
    }
  }
}

// ========================= MQTT =========================
void publishSensorData() {
  if (!mqtt.connected()) { return; }

  // Chua co du lieu DHT hop le thi khoan publish (backend bat buoc temp/hum).
  if (isnan(lastTemp) || isnan(lastHum)) {
    Serial.println("[MQTT] Cho du lieu DHT11 hop le...");
    return;
  }

  // Van gui distance=999 de client cu khong hieu nham khi mat echo;
  // cac client moi dung waterValid/waterLevel/waterPercent.
  const float waterForPayload = isnan(waterDistanceCm) ? 999.0F : waterDistanceCm;

  char payload[512];
  snprintf(
      payload, sizeof(payload),
      "{\"temp\":%.1f,\"hum\":%.1f,\"dhtValid\":%d,\"soil\":%d,\"soilRaw\":%d,\"soilValid\":%d,\"water\":%.1f,"
      "\"waterLevel\":%.1f,\"waterPercent\":%d,\"waterValid\":%d,\"lowWater\":%d,"
      "\"light\":%d,\"lightPercent\":%d,\"led\":%d,\"pump\":%d,\"auto\":%d,"
      "\"runtime\":%lu,\"commandId\":\"%s\",\"commandAccepted\":%d,\"commandReason\":\"%s\"}",
      lastTemp, lastHum, dhtSensorValid ? 1 : 0, soilPercent, soilRaw, soilSensorValid ? 1 : 0, waterForPayload,
      waterLevelCm, waterPercent, waterSensorValid ? 1 : 0, lowWater ? 1 : 0, lightRaw, lightPercent, ledOn ? 1 : 0,
      pumpOn ? 1 : 0, autoMode ? 1 : 0, (unsigned long)currentRuntimeSec(), lastCommandId, lastCommandAccepted ? 1 : 0,
      lastCommandReason
  );

  if (mqtt.publish(TOPIC_DATA, payload)) {
    Serial.printf("[MQTT] Publish: %s\n", payload);
    lastCommandId[0] = '\0';
    lastCommandReason[0] = '\0';
  } else {
    Serial.println("[MQTT] Publish that bai");
  }
}

bool extractJsonString(const char *json, const char *key, char *out, size_t outSize) {
  char marker[40];
  snprintf(marker, sizeof(marker), "\"%s\":\"", key);
  const char *start = strstr(json, marker);
  if (!start) { return false; }
  start += strlen(marker);
  const char *end = strchr(start, '"');
  if (!end) { return false; }
  const size_t length = min((size_t)(end - start), outSize - 1);
  memcpy(out, start, length);
  out[length] = '\0';
  return true;
}

// Nhan lenh JSON tu backend va publish telemetry ACK cung commandId.
void onMqttMessage(char *topic, byte *payload, unsigned int length) {
  char msg[160];
  const unsigned int n = min(length, (unsigned int)(sizeof(msg) - 1));
  memcpy(msg, payload, n);
  msg[n] = '\0';
  Serial.printf("[MQTT] Lenh tu %s: %s\n", topic, msg);

  char device[16] = "";
  char status[8] = "";
  char commandId[48] = "";
  extractJsonString(msg, "device", device, sizeof(device));
  extractJsonString(msg, "status", status, sizeof(status));
  extractJsonString(msg, "commandId", commandId, sizeof(commandId));

  const bool statusValid = strcmp(status, "ON") == 0 || strcmp(status, "OFF") == 0;
  const bool statusOn = strcmp(status, "ON") == 0;
  if (!statusValid) {
    setCommandAck(commandId, false, "invalid_status");
    return;
  }

  if (strcmp(device, "auto") == 0) {
    setMode(statusOn);
    setCommandAck(commandId, true, statusOn ? "auto_enabled" : "manual_enabled");
  } else if (strcmp(device, "pump") == 0) {
    if (autoMode) {
      Serial.println("[MQTT] Dang o Auto, bo qua lenh bom thu cong");
      setCommandAck(commandId, false, "pump_locked_in_auto_mode");
      return;
    }
    if (statusOn && lowWater) {
      Serial.println("[MQTT] Binh can nuoc, tu choi bat bom");
      setCommandAck(commandId, false, "low_water_or_sensor_fault");
      return;
    }
    setPump(statusOn);
    setCommandAck(commandId, true, statusOn ? "pump_on" : "pump_off");
  } else {
    setCommandAck(commandId, false, "invalid_device");
  }
}

void ensureNetwork() {
  const uint32_t now = millis();

  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiRetryMs > 5000) {
      lastWifiRetryMs = now;
      Serial.println("[WIFI] Mat ket noi, thu lai...");
      WiFi.reconnect();
    }
    return;
  }

  if (!mqtt.connected() && now - lastMqttRetryMs > 5000) {
    lastMqttRetryMs = now;
    String clientId = "plantcare-esp32-" + String((uint32_t)ESP.getEfuseMac(), HEX);
    Serial.printf("[MQTT] Dang ket noi %s:%u...\n", MQTT_HOST, MQTT_PORT);

    if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)) {
      Serial.println("[MQTT] Ket noi thanh cong");
      mqtt.subscribe(TOPIC_CONTROL, 1);
      forcePublish = true;
    } else {
      Serial.printf("[MQTT] That bai, rc=%d\n", mqtt.state());
    }
  }
}

// ========================= SETUP / LOOP =========================
void setup() {
  Serial.begin(115200);
  delay(500);

  pinMode(BUTTON_PIN, INPUT_PULLUP);
  // Ghi nhan vi tri cong tac luc khoi dong de khong bi tinh la 1 lan gat.
  lastButtonState = digitalRead(BUTTON_PIN);
  stableButtonState = lastButtonState;
  Serial.printf("[BUTTON] GPIO%u startup raw=%d (nhan=%u)\n", BUTTON_PIN, stableButtonState, BUTTON_ACTIVE_LEVEL);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(SOIL_POWER_PIN, LOW);
  pinMode(SOIL_POWER_PIN, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  setLed(false);
  setRelay(false);
  setBuzzer(false);

  pinMode(ULTRASONIC_TRIG_PIN, OUTPUT);
  pinMode(ULTRASONIC_ECHO_PIN, INPUT);
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);

  analogReadResolution(12);
  analogSetPinAttenuation(LIGHT_PIN, ADC_11db);
  analogSetPinAttenuation(SOIL_PIN, ADC_11db);

  dht.setup(DHT_PIN, DHTesp::DHT11);

  Serial.printf("\n[WIFI] Ket noi vao %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  const uint32_t startMs = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startMs < 20000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI] OK, IP: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[WIFI] Chua ket noi duoc, se thu lai trong loop");
  }

  // HiveMQ Cloud dung TLS; bo qua kiem tra chung chi cho gon (du an mon hoc).
  tlsClient.setInsecure();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  mqtt.setBufferSize(512);

  Serial.println("[SYS] Khoi dong xong, mode mac dinh: AUTOMATION");
}

void loop() {
  ensureNetwork();
  mqtt.loop();
  handleButton();
  updateTimedOutputs();

  if (millis() - lastSensorMs >= SENSOR_INTERVAL_MS || forcePublish) {
    lastSensorMs = millis();
    forcePublish = false;

    readSensors();
    applyControlRules();
    updateLightRule();
    publishSensorData();
  }
}
