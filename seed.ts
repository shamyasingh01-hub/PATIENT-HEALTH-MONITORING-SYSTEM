import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { Doctor } from '../models/Doctor';
import { Patient } from '../models/Patient';
import { Device } from '../models/Device';
import { SensorReading } from '../models/SensorReading';
import { Alert } from '../models/Alert';
import { hashDeviceKey } from '../utils/crypto';

export const seedDatabase = async (): Promise<void> => {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log('[Seed] Database already contains data — skipping initial seed.');
    return;
  }

  console.log('[Seed] Seeding initial demo users, doctors, patients, devices, and 7-day history...');

  const saltRounds = 10;
  const adminPasswordHash = await bcrypt.hash('Admin@123', saltRounds);
  const doctorPasswordHash = await bcrypt.hash('Doctor@123', saltRounds);
  const patientPasswordHash = await bcrypt.hash('Patient@123', saltRounds);

  await User.create({
    name: 'System Administrator',
    email: 'admin@demo.com',
    passwordHash: adminPasswordHash,
    role: 'admin',
    phone: '+1 (555) 100-0001',
    age: 38,
  });

  const doctorUser1 = await User.create({
    name: 'Dr. Elena Vance',
    email: 'doctor@demo.com',
    passwordHash: doctorPasswordHash,
    role: 'doctor',
    phone: '+1 (555) 204-8891',
    age: 41,
  });

  const doctorUser2 = await User.create({
    name: 'Dr. Marcus Chen',
    email: 'doctor2@demo.com',
    passwordHash: doctorPasswordHash,
    role: 'doctor',
    phone: '+1 (555) 204-8892',
    age: 46,
  });

  const doctor1 = await Doctor.create({
    userId: doctorUser1._id,
    specialization: 'Cardiology & Telemetry',
    licenseNumber: 'MD-CARD-4821',
    department: 'Remote Cardiac Care',
    hospital: 'PulseCare Medical Center',
    bio: 'Specialist in remote telemetry, continuous vitals monitoring, and preventive cardiology.',
  });

  const doctor2 = await Doctor.create({
    userId: doctorUser2._id,
    specialization: 'Pulmonology & Critical Care',
    licenseNumber: 'MD-PULM-7394',
    department: 'Respiratory Telemetry',
    hospital: 'PulseCare Medical Center',
    bio: 'Focused on oxygen saturation trends and post-discharge respiratory monitoring.',
  });

  const patientUser1 = await User.create({
    name: 'Aarav Sharma',
    email: 'patient@demo.com',
    passwordHash: patientPasswordHash,
    role: 'patient',
    phone: '+1 (555) 391-1201',
    age: 34,
  });

  const patient1 = await Patient.create({
    userId: patientUser1._id,
    patientCode: 'PATIENT_001',
    name: 'Aarav Sharma',
    age: 34,
    gender: 'male',
    email: 'patient@demo.com',
    phone: '+1 (555) 391-1201',
    bloodGroup: 'O+',
    emergencyContact: 'Priya Sharma (+1 555-391-1299)',
    medicalNotes: 'Routine post-recovery vitals monitoring via wearable ESP32 sensor unit.',
    assignedDoctorId: doctor1._id,
    deviceId: 'ESP32_001',
    monitoringStatus: 'stable',
    lastReadingAt: new Date(),
    isDemo: true,
  });

  const patient2 = await Patient.create({
    userId: null,
    patientCode: 'PATIENT_002',
    name: 'Maya Lin',
    age: 58,
    gender: 'female',
    email: 'maya.lin@demo.com',
    phone: '+1 (555) 482-9910',
    bloodGroup: 'A+',
    emergencyContact: 'David Lin (+1 555-482-9911)',
    medicalNotes: 'Monitoring nocturnal heart rate variability and resting body temperature.',
    assignedDoctorId: doctor1._id,
    deviceId: 'ESP32_002',
    monitoringStatus: 'attention',
    lastReadingAt: new Date(),
    isDemo: true,
  });

  const patient3 = await Patient.create({
    userId: null,
    patientCode: 'PATIENT_003',
    name: 'Robert Miller',
    age: 67,
    gender: 'male',
    email: 'robert.miller@demo.com',
    phone: '+1 (555) 619-3304',
    bloodGroup: 'B+',
    emergencyContact: 'Claire Miller (+1 555-619-3305)',
    medicalNotes: 'COPD home oxygen saturation and resting pulse telemetry monitoring.',
    assignedDoctorId: doctor2._id,
    deviceId: 'ESP32_003',
    monitoringStatus: 'stable',
    lastReadingAt: new Date(),
    isDemo: true,
  });

  await Device.create([
    {
      deviceId: 'ESP32_001',
      name: 'ESP32 Wearable Kit #1 (Aarav)',
      apiKeyHash: hashDeviceKey('esp32-demo-key-001'),
      apiKeyHint: '...ey-001',
      patientId: patient1._id,
      status: 'online',
      firmwareVersion: '1.2.0',
      lastSeenAt: new Date(),
      isDemo: true,
    },
    {
      deviceId: 'ESP32_002',
      name: 'ESP32 Bedside Unit #2 (Maya)',
      apiKeyHash: hashDeviceKey('esp32-demo-key-002'),
      apiKeyHint: '...ey-002',
      patientId: patient2._id,
      status: 'online',
      firmwareVersion: '1.2.0',
      lastSeenAt: new Date(),
      isDemo: true,
    },
    {
      deviceId: 'ESP32_003',
      name: 'ESP32 PulseOx Node #3 (Robert)',
      apiKeyHash: hashDeviceKey('esp32-demo-key-003'),
      apiKeyHint: '...ey-003',
      patientId: patient3._id,
      status: 'offline',
      firmwareVersion: '1.1.4',
      lastSeenAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      isDemo: true,
    },
  ]);

  // Generate 7 days of 2-hourly readings (84 points per patient)
  const patientsList = [
    { doc: patient1, baseHr: 74, baseTemp: 36.7, baseSpo2: 98, dev: 'ESP32_001' },
    { doc: patient2, baseHr: 84, baseTemp: 37.0, baseSpo2: 96, dev: 'ESP32_002' },
    { doc: patient3, baseHr: 78, baseTemp: 36.6, baseSpo2: 94, dev: 'ESP32_003' },
  ];

  const readingsToInsert: Array<Record<string, unknown>> = [];
  const alertsToInsert: Array<Record<string, unknown>> = [];
  const now = Date.now();
  const pointsPerPatient = 84; // 7 days * 12 readings/day (every 2 hours)

  for (const p of patientsList) {
    for (let i = pointsPerPatient; i >= 0; i--) {
      const recordedAt = new Date(now - i * 2 * 60 * 60 * 1000);
      const circadian = Math.sin((i / 12) * Math.PI * 2);

      let hr = Math.round(p.baseHr + circadian * 6 + (Math.random() * 6 - 3));
      let temp = Number((p.baseTemp + circadian * 0.25 + (Math.random() * 0.2 - 0.1)).toFixed(1));
      let spo2 = Math.round(p.baseSpo2 + (Math.random() * 2 - 1));

      // Inject realistic abnormal events in the 7-day history
      if (p.doc.patientCode === 'PATIENT_001' && (i === 18 || i === 55)) {
        hr = 129;
        alertsToInsert.push({
          patientId: p.doc._id,
          patientCode: p.doc.patientCode,
          patientName: p.doc.name,
          deviceId: p.dev,
          metric: 'heartRate',
          value: hr,
          thresholdMin: 50,
          thresholdMax: 120,
          severity: 'warning',
          title: '[DEMO DATA] Heart Rate above configured range',
          message: `[DEMO DATA] Heart Rate reading of ${hr} bpm for ${p.doc.name} (${p.doc.patientCode}) is above the configured range (50–120 bpm). Informational monitoring alert only — not a medical diagnosis.`,
          isRead: i === 55,
          acknowledged: i === 55,
          acknowledgedBy: i === 55 ? doctorUser1._id : null,
          acknowledgedAt: i === 55 ? new Date(recordedAt.getTime() + 15 * 60000) : null,
          isDemo: true,
          createdAt: recordedAt,
          updatedAt: recordedAt,
        });
      }

      if (p.doc.patientCode === 'PATIENT_002' && (i === 4 || i === 32)) {
        temp = 38.4;
        alertsToInsert.push({
          patientId: p.doc._id,
          patientCode: p.doc.patientCode,
          patientName: p.doc.name,
          deviceId: p.dev,
          metric: 'temperature',
          value: temp,
          thresholdMin: 35.5,
          thresholdMax: 37.9,
          severity: 'warning',
          title: '[DEMO DATA] Body Temperature above configured range',
          message: `[DEMO DATA] Body Temperature reading of ${temp} °C for ${p.doc.name} (${p.doc.patientCode}) is above the configured range (35.5–37.9 °C). Informational monitoring alert only — not a medical diagnosis.`,
          isRead: i === 32,
          acknowledged: false,
          isDemo: true,
          createdAt: recordedAt,
          updatedAt: recordedAt,
        });
      }

      if (p.doc.patientCode === 'PATIENT_003' && (i === 10 || i === 44)) {
        spo2 = 89;
        alertsToInsert.push({
          patientId: p.doc._id,
          patientCode: p.doc.patientCode,
          patientName: p.doc.name,
          deviceId: p.dev,
          metric: 'spo2',
          value: spo2,
          thresholdMin: 92,
          thresholdMax: 100,
          severity: 'critical',
          title: '[DEMO DATA] Blood Oxygen (SpO2) below configured range',
          message: `[DEMO DATA] Blood Oxygen (SpO2) reading of ${spo2} % for ${p.doc.name} (${p.doc.patientCode}) is below the configured range (92–100 %). Informational monitoring alert only — not a medical diagnosis.`,
          isRead: false,
          acknowledged: false,
          isDemo: true,
          createdAt: recordedAt,
          updatedAt: recordedAt,
        });
      }

      spo2 = Math.min(100, Math.max(85, spo2));
      readingsToInsert.push({
        patientId: p.doc._id,
        patientCode: p.doc.patientCode,
        deviceId: p.dev,
        heartRate: hr,
        temperature: temp,
        spo2,
        isDemo: true,
        recordedAt,
      });
    }
  }

  await SensorReading.insertMany(readingsToInsert);
  await Alert.insertMany(alertsToInsert);

  console.log(
    `[Seed] Seeded 4 users, 2 doctors, 3 patients, 3 devices, ${readingsToInsert.length} readings, and ${alertsToInsert.length} alerts.`
  );
};
