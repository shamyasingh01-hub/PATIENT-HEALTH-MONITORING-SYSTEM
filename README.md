# ESP32 Hardware Setup & Wiring Guide

This folder contains the Arduino firmware (`esp32_patient_monitor.ino`) for connecting an **ESP32** with **Pulse Sensor**, **DS18B20**, and **MAX30100** to the PulseCare IoT backend.

> **No hardware yet?** You do not need sensors connected to run or demonstrate the application. Use **Demo Mode** inside the web app (`Start Demo Monitoring`).

---

## 1. Wiring Tables

### A. MAX30100 Pulse Oximeter & Heart Rate Sensor (I2C)
| MAX30100 Pin | ESP32 Pin | Notes |
|---|---|---|
| `VIN` | `3.3V` | Use 3.3V (check module regulator if 5V board) |
| `GND` | `GND` | Common ground |
| `SDA` | `GPIO 21` | Default ESP32 I2C SDA |
| `SCL` | `GPIO 22` | Default ESP32 I2C SCL |

### B. DS18B20 Digital Temperature Sensor (OneWire)
| DS18B20 Pin | ESP32 Pin | Notes |
|---|---|---|
| `VCC` (Red) | `3.3V` | Power supply |
| `GND` (Black) | `GND` | Common ground |
| `DATA` (Yellow) | `GPIO 4` | **Connect a 4.7kΩ pull-up resistor between DATA and 3.3V** |

### C. Analog Pulse Sensor
| Pulse Sensor Pin | ESP32 Pin | Notes |
|---|---|---|
| `VCC` | `3.3V` | Keep at 3.3V to protect ESP32 ADC pin |
| `GND` | `GND` | Common ground |
| `SIGNAL` | `GPIO 34` | ADC1 input-only pin (safe during Wi-Fi use) |

---

## 2. Required Arduino IDE Libraries

Install these via **Arduino IDE → Sketch → Include Library → Manage Libraries**:
1. **ArduinoJson** (by Benoit Blanchon, v6.x or v7.x)
2. **MAX30100lib** (by OXullo Intersecans — provides `MAX30100_PulseOximeter.h`)
3. **OneWire** (by Paul Stoffregen)
4. **DallasTemperature** (by Miles Burton)

Board Package:
- **esp32 by Espressif Systems** (via Boards Manager)

---

## 3. Find Your PC's Local IP Address

The ESP32 cannot reach `localhost` because `localhost` refers to the ESP32 itself. You must set `SERVER_URL` in `esp32_patient_monitor.ino` to your PC's LAN IPv4 address (e.g. `http://192.168.1.42:5000/api/sensor-data`).

### Windows
1. Open **Command Prompt** or **PowerShell**.
2. Run:
   ```powershell
   ipconfig
   ```
3. Look under your active Wi-Fi adapter (`Wireless LAN adapter Wi-Fi`) for **IPv4 Address** (e.g., `192.168.1.42`).
4. Update `SERVER_URL` in `esp32_patient_monitor.ino`:
   ```cpp
   const char* SERVER_URL = "http://192.168.1.42:5000/api/sensor-data";
   ```
5. Make sure Windows Defender Firewall allows inbound TCP traffic on port `5000` on your Private network, and ensure the ESP32 and PC are on the **same 2.4 GHz Wi-Fi network**.

### macOS / Linux
Run:
```bash
ifconfig | grep "inet "
# or on Linux:
hostname -I
```

---

## 4. Device API Keys

Default seeded ESP32 devices and keys:
- `ESP32_001` → `PATIENT_001` → `x-device-key: esp32-demo-key-001`
- `ESP32_002` → `PATIENT_002` → `x-device-key: esp32-demo-key-002`
- `ESP32_003` → `PATIENT_003` → `x-device-key: esp32-demo-key-003`

Admins can register additional devices or rotate keys in the **Admin Console** (`/admin`).
