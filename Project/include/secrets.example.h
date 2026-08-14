#pragma once

#include <stdint.h>

constexpr char WIFI_SSID[] = "your-2.4ghz-wifi";
constexpr char WIFI_PASSWORD[] = "your-wifi-password";

constexpr char MQTT_HOST[] = "your-broker.example.com";
constexpr uint16_t MQTT_PORT = 8883;
constexpr char MQTT_USER[] = "your-mqtt-user";
constexpr char MQTT_PASS[] = "your-mqtt-password";

constexpr char TOPIC_DATA[] = "plant/sensor/dataPublish";
constexpr char TOPIC_CONTROL[] = "plant/device/control";
