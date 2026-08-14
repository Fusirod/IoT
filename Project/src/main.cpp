#include <Arduino.h>
#include <DHT.h>

// ========================= KHAI BAO CHAN =========================
constexpr uint8_t SWITCH_PIN = 18;
constexpr uint8_t RELAY_PIN = 27;
constexpr uint8_t DHT_PIN = 17;
constexpr uint8_t BUZZER_PIN = 22;
constexpr uint8_t LIGHT_PIN = 34;
constexpr uint8_t SOIL_PIN = 35;
constexpr uint8_t ULTRASONIC_TRIG_PIN = 14;
constexpr uint8_t ULTRASONIC_ECHO_PIN = 13;

constexpr uint8_t DHT_TYPE = DHT11;

// Doi true/false neu module relay hoac buzzer cua ban dung muc kich nguoc lai.
constexpr bool RELAY_ACTIVE_LOW = true;
constexpr bool BUZZER_ACTIVE_HIGH = true;

// Cong tac noi giua GPIO18 va GND.
constexpr uint8_t SWITCH_ACTIVE_LEVEL = LOW;

constexpr uint32_t SENSOR_INTERVAL_MS = 2000;
constexpr uint32_t ULTRASONIC_TIMEOUT_US = 30000;

DHT dht(DHT_PIN, DHT_TYPE);
uint32_t lastSensorReadMs = 0;

void setRelay(bool turnOn) {
  const uint8_t activeLevel = RELAY_ACTIVE_LOW ? LOW : HIGH;
  digitalWrite(RELAY_PIN, turnOn ? activeLevel : !activeLevel);
}

void setBuzzer(bool turnOn) {
  const uint8_t activeLevel = BUZZER_ACTIVE_HIGH ? HIGH : LOW;
  digitalWrite(BUZZER_PIN, turnOn ? activeLevel : !activeLevel);
}

float readDistanceCm() {
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(ULTRASONIC_TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);

  const uint32_t duration =
      pulseIn(ULTRASONIC_ECHO_PIN, HIGH, ULTRASONIC_TIMEOUT_US);

  if (duration == 0) {
    return NAN;
  }

  return duration * 0.0343F / 2.0F;
}

void testRelayAndBuzzer() {
  Serial.println("[TEST] Relay ON trong 1 giay");
  setRelay(true);
  delay(1000);
  setRelay(false);
  Serial.println("[TEST] Relay OFF");

  Serial.println("[TEST] Buzzer keu trong 300 ms");
  setBuzzer(true);
  delay(300);
  setBuzzer(false);
  Serial.println("[TEST] Buzzer OFF");
}

void printSensorValues() {
  const bool switchActive = digitalRead(SWITCH_PIN) == SWITCH_ACTIVE_LEVEL;
  const float temperature = dht.readTemperature();
  const float humidity = dht.readHumidity();
  const int lightRaw = analogRead(LIGHT_PIN);
  const int soilRaw = analogRead(SOIL_PIN);
  const float distanceCm = readDistanceCm();

  Serial.println("\n========== KET QUA TEST ==========");
  Serial.printf("Cong tac GPIO%u: %s\n", SWITCH_PIN,
                switchActive ? "DANG BAT" : "DANG TAT");

  if (isnan(temperature) || isnan(humidity)) {
    Serial.printf("DHT11 GPIO%u: LOI DOC DU LIEU\n", DHT_PIN);
  } else {
    Serial.printf("DHT11 GPIO%u - Nhiet do: %.1f C, do am: %.1f %%\n",
                  DHT_PIN, temperature, humidity);
  }

  Serial.printf("Anh sang AO GPIO%u: %d / 4095\n", LIGHT_PIN, lightRaw);
  Serial.printf("Do am dat AO GPIO%u: %d / 4095\n", SOIL_PIN, soilRaw);

  if (isnan(distanceCm)) {
    Serial.printf("Ultrasonic TRIG GPIO%u / ECHO GPIO%u: KHONG CO PHAN HOI\n",
                  ULTRASONIC_TRIG_PIN, ULTRASONIC_ECHO_PIN);
  } else {
    Serial.printf("Ultrasonic: %.1f cm\n", distanceCm);
  }

  Serial.println("==================================");
}

void setup() {
  Serial.begin(115200);
  delay(500);

  pinMode(SWITCH_PIN, INPUT_PULLUP);

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  setRelay(false);
  setBuzzer(false);

  pinMode(ULTRASONIC_TRIG_PIN, OUTPUT);
  pinMode(ULTRASONIC_ECHO_PIN, INPUT);
  digitalWrite(ULTRASONIC_TRIG_PIN, LOW);

  analogReadResolution(12);
  analogSetPinAttenuation(LIGHT_PIN, ADC_11db);
  analogSetPinAttenuation(SOIL_PIN, ADC_11db);

  dht.begin();

  Serial.println("Khoi dong chuong trinh test linh kien ESP32...");
  testRelayAndBuzzer();
  printSensorValues();
  lastSensorReadMs = millis();
}

void loop() {
  if (millis() - lastSensorReadMs < SENSOR_INTERVAL_MS) {
    return;
  }

  lastSensorReadMs = millis();
  printSensorValues();
}
