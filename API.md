# PulseCare IoT — API & Socket.IO Reference

Base URL: `http://localhost:5000/api`

All authenticated routes require header:
`Authorization: Bearer <JWT_TOKEN>`

---

## Health Check
- `GET /api/health` — Returns `{ status: "ok", dbMode, uptimeSeconds, timestamp }`.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new `patient` or `doctor`. Returns `{ token, user, doctor, patient }`.
- `POST /api/auth/login` — Authenticate with `{ email, password }`. Returns `{ token, user, doctor, patient }`.
- `GET /api/auth/me` — Returns current user and role profile.
- `PATCH /api/auth/profile` — Update name, phone, age, avatarUrl, and role-specific metadata.
- `POST /api/auth/change-password` — Update password with `{ currentPassword, newPassword }`.

## ESP32 Hardware Telemetry Ingestion (`/api/sensor-data`)
- `POST /api/sensor-data`
  - **Headers**: `Content-Type: application/json`, `x-device-key: <DEVICE_API_KEY>`
  - **Body**:
    ```json
    {
      "deviceId": "ESP32_001",
      "patientId": "PATIENT_001",
      "heartRate": 78,
      "temperature": 36.8,
      "spo2": 98
    }
    ```
  - **Validation**: `heartRate` (20–250), `temperature` (25–45), `spo2` (40–100).
  - **Pipeline**: Authenticates device key -> stores `SensorReading` -> evaluates thresholds -> creates informational `Alert` records if out of range -> broadcasts Socket.IO events.
- `GET /api/sensor-data/patient/:patientId?range=24h&limit=120` — Fetch historical readings (`live`, `24h`, `7d`, `30d`, or `from`/`to`).

## Demo Mode Simulator (`/api/demo`)
- `GET /api/demo/status` — Lists active simulated patient IDs in caller's scope.
- `POST /api/demo/start` — Body `{ patientId? }`. Starts 2-second physiological simulator (`isDemo: true`).
- `POST /api/demo/stop` — Body `{ patientId? }`. Stops simulator for the patient.

## Patients (`/api/patients`)
- `GET /api/patients?search=&status=&doctorId=&page=1&limit=10` — Role-scoped patient list with latest reading & active alert count.
- `GET /api/patients/doctors/list` — List doctors for assignment.
- `GET /api/patients/:id` — Detailed profile, device info, recent readings, and alerts.
- `POST /api/patients` (`admin`, `doctor`) — Create patient.
- `PATCH /api/patients/:id` — Update patient info.
- `PATCH /api/patients/:id/thresholds` (`admin`, `doctor`) — Update `{ heartRate, temperature, spo2 }` safe ranges.
- `DELETE /api/patients/:id` (`admin`, `doctor`) — Delete patient and associated telemetry.

## Alerts (`/api/alerts`)
- `GET /api/alerts?patientId=&severity=&status=&isDemo=&page=1&limit=20` — Returns alerts plus `unreadCount` and `unacknowledgedCount`.
- `PATCH /api/alerts/:id/read` — Mark alert read/unread.
- `PATCH /api/alerts/:id/acknowledge` — Acknowledge alert.
- `POST /api/alerts/mark-all-read` — Mark all accessible unread alerts as read.

## Analytics & Exports (`/api/analytics`)
- `GET /api/analytics/summary?patientId=&period=weekly&from=&to=` — Aggregated min/avg/max KPIs, readings, and alerts.
- `GET /api/analytics/export/csv?patientId=&period=weekly` — Downloads CSV report.

## Admin Console (`/api/admin`) — `admin` role only
- `GET /api/admin/stats` — System counts, DB mode, uptime, recent alerts.
- `GET /api/admin/users` — List all users.
- `PATCH /api/admin/users/:id/status` — Activate/deactivate user.
- `GET /api/admin/devices` — List registered ESP32 devices.
- `POST /api/admin/devices` — Register device and generate one-time `x-device-key`.
- `POST /api/admin/devices/:id/rotate-key` — Rotate device API key.
- `PATCH /api/admin/devices/:id` — Update device name or linked patient.

---

## Socket.IO Events
Connect with `{ auth: { token: "<JWT_TOKEN>" } }`.
- `connection:ready` — Emitted after JWT verification and room assignment.
- `sensor:reading` — Real-time reading packet (both hardware and `isDemo: true` streams).
- `alert:new` — Emitted immediately when a reading violates patient thresholds.
- `device:status` — Emitted when an ESP32 device comes online.
- `demo:status` — Emitted when Demo Mode starts or stops for a patient.
