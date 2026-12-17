/*
 * Patient Health Monitoring System — ESP32 Firmware
 * Sensors:
 *   - Analog Pulse Sensor -> GPIO 34 (ADC1) for Heart Rate (BPM)
 *   - DS18B20             -> GPIO 4 (OneWire + 4.7k pull-up) for Body Temp (°C)
 *   - MAX30100            -> GPIO 21 (SDA) & GPIO 22 (SCL) for SpO2 (%)
 *
 * Sends JSON payload every 2 seconds over Wi-Fi to:
 *   POST /api/sensor-data
 *   Header: x-device-key: <DEVICE_API_KEY>
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include "MAX30100_PulseOximeter.h"

// ==================== USER CONFIGURATION ====================
const char* WIFI_SSID       = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";

// Replace 192.168.1.100 with your PC's local IPv4 address (see hardware/README.md)
const char* SERVER_URL      = "http://192.168.1.100:5000/api/sensor-data";

const char* DEVICE_ID       = "ESP32_001";
const char* PATIENT_ID      = "PATIENT_001";
const char* DEVICE_API_KEY  = "esp32-demo-key-001";
// ============================================================

// Pin Definitions
#define PULSE_PIN           34   // Analog ADC1 pin for Pulse Sensor
#define ONE_WIRE_BUS        4    // Digital pin for DS18B20
#define SEND_INTERVAL_MS    2000 // Transmit every 2 seconds
#define WIFI_RETRY_MS       5000

// Sensor Objects
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature tempSensors(&oneWire);
PulseOximeter pox;

// Runtime State
unsigned long lastSendTime = 0;
unsigned long lastWifiAttempt = 0;
unsigned long lastBeatTime = 0;
bool max30100Ready = false;
float smoothedBpm = 72.0;
int pulseThreshold = 2100; // Adjust based on your 3.3V ADC baseline (0..4095)
bool pulseHigh = false;

void onBeatDetected() {
  unsigned long now = millis();
  unsigned long delta = now - lastBeatTime;
  if (lastBeatTime > 0 && delta > 300 && delta < 2000) {
    float instantBpm = 60000.0 / (float)delta;
    if (instantBpm >= 40.0 && instantBpm <= 200.0) {
      smoothedBpm = (smoothedBpm * 0.7) + (instantBpm * 0.3);
    }
  }
  lastBeatTime = now;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  unsigned long now = millis();
  if (now - lastWifiAttempt < WIFI_RETRY_MS) return;
  lastWifiAttempt = now;

  Serial.printf("[WiFi] Connecting to %s...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(250);
    Serial.print(".");
    attempts++;
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("[WiFi] Connected! ESP32 IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("[WiFi] Connection failed. Will retry...");
  }
}

int readPulseSensorBpm() {
  int rawValue = analogRead(PULSE_PIN);
  unsigned long now = millis();

  if (rawValue > pulseThreshold && !pulseHigh) {
    pulseHigh = true;
    unsigned long delta = now - lastBeatTime;
    if (lastBeatTime > 0 && delta > 300 && delta < 1800) {
      float instantBpm = 60000.0 / (float)delta;
      if (instantBpm >= 40.0 && instantBpm <= 200.0) {
        smoothedBpm = (smoothedBpm * 0.75) + (instantBpm * 0.25);
      }
    }
    lastBeatTime = now;
  } else if (rawValue < (pulseThreshold - 150)) {
    pulseHigh = false;
  }

  // Fallback to MAX30100 heart rate if analog sensor is idle
  if (max30100Ready && (now - lastBeatTime > 5000)) {
    float poxHr = pox.getHeartRate();
    if (poxHr >= 40.0 && poxHr <= 200.0) {
      smoothedBpm = poxHr;
    }
  }

  return (int)round(smoothedBpm);
}

float readBodyTemperature() {
  tempSensors.requestTemperatures();
  float tempC = tempSensors.getTempCByIndex(0);
  if (tempC == DEVICE_DISCONNECTED_C || tempC < 25.0 || tempC > 45.0) {
    Serial.println("[Sensor] DS18B20 disconnected or out of range!");
    return -1.0;
  }
  return roundf(tempC * 10.0) / 10.0;
}

int readSpo2() {
  if (!max30100Ready) return -1;
  int spo2 = (int)pox.getSpO2();
  if (spo2 < 40 || spo2 > 100) {
    return -1;
  }
  return spo2;
}

void sendTelemetry(int heartRate, float temperature, int spo2) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[HTTP] Skipping POST — Wi-Fi not connected.");
    return;
  }

  HTTPClient http;
  String url = String(SERVER_URL);

  if (url.startsWith("https://")) {
    WiFiClientSecure client;
    client.setInsecure(); // Replace with root CA certificate in production
    http.begin(client, url);
  } else {
    WiFiClient client;
    http.begin(client, url);
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);
  http.setTimeout(4000);

  StaticJsonDocument<256> doc;
  doc["deviceId"] = DEVICE_ID;
  doc["patientId"] = PATIENT_ID;
  doc["heartRate"] = heartRate;
  doc["temperature"] = temperature;
  doc["spo2"] = spo2;

  String payload;
  serializeJson(doc, payload);

  int httpCode = http.POST(payload);
  if (httpCode > 0) {
    String response = http.getString();
    Serial.printf("[HTTP] POST %d -> %s\n", httpCode, response.c_str());
  } else {
    Serial.printf("[HTTP] POST failed: %s\n", http.errorToString(httpCode).c_str());
  }

  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PulseCare IoT ESP32 Monitor Starting ===");

  pinMode(PULSE_PIN, INPUT);
  analogReadResolution(12);

  tempSensors.begin();
  Wire.begin(21, 22);

  if (pox.begin()) {
    max30100Ready = true;
    pox.setIRLedCurrent(MAX30100_LED_CURR_7_6MA);
    pox.setOnBeatDetectedCallback(onBeatDetected);
    Serial.println("[MAX30100] Initialized successfully.");
  } else {
    max30100Ready = false;
    Serial.println("[MAX30100] Not detected. Check SDA/SCL wiring and pull-ups.");
  }

  connectWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (max30100Ready) {
    pox.update();
  }

  // Continuously sample analog pulse waveform
  int hr = readPulseSensorBpm();

  unsigned long now = millis();
  if (now - lastSendTime >= SEND_INTERVAL_MS) {
    lastSendTime = now;

    float temp = readBodyTemperature();
    int spo2 = readSpo2();

    if (temp < 0 || spo2 < 0) {
      Serial.println("[Telemetry] Waiting for valid DS18B20 & MAX30100 sensor readings...");
      return;
    }

    Serial.printf("[Telemetry] HR=%d bpm | Temp=%.1f C | SpO2=%d%%\n", hr, temp, spo2);
    sendTelemetry(hr, temp, spo2);
  }
}
