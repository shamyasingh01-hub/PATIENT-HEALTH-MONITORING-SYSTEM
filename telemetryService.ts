import { IPatient } from '../models/Patient';
import { SensorReading, ISensorReading } from '../models/SensorReading';
import { Alert, IAlert, AlertMetric, AlertSeverity } from '../models/Alert';
import { Device } from '../models/Device';
import { emitToPatientAudience } from './socketService';

export interface ProcessReadingInput {
  patient: IPatient;
  deviceId: string;
  heartRate: number;
  temperature: number;
  spo2: number;
  isDemo: boolean;
  recordedAt?: Date;
}

interface ThresholdCheck {
  metric: AlertMetric;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  severity: AlertSeverity;
}

const DISCLAIMER_NOTE =
  'Informational monitoring alert only — not a medical diagnosis.';

const evaluateThresholds = (
  patient: IPatient,
  heartRate: number,
  temperature: number,
  spo2: number
): ThresholdCheck[] => {
  const alerts: ThresholdCheck[] = [];
  const { thresholds } = patient;

  if (heartRate < thresholds.heartRate.min || heartRate > thresholds.heartRate.max) {
    const severity: AlertSeverity =
      heartRate < thresholds.heartRate.min - 10 ||
      heartRate > thresholds.heartRate.max + 20
        ? 'critical'
        : 'warning';
    alerts.push({
      metric: 'heartRate',
      label: 'Heart Rate',
      unit: 'bpm',
      value: heartRate,
      min: thresholds.heartRate.min,
      max: thresholds.heartRate.max,
      severity,
    });
  }

  if (
    temperature < thresholds.temperature.min ||
    temperature > thresholds.temperature.max
  ) {
    const severity: AlertSeverity =
      temperature < thresholds.temperature.min - 1.0 ||
      temperature > thresholds.temperature.max + 1.1
        ? 'critical'
        : 'warning';
    alerts.push({
      metric: 'temperature',
      label: 'Body Temperature',
      unit: '°C',
      value: temperature,
      min: thresholds.temperature.min,
      max: thresholds.temperature.max,
      severity,
    });
  }

  if (spo2 < thresholds.spo2.min || spo2 > thresholds.spo2.max) {
    const severity: AlertSeverity = spo2 < thresholds.spo2.min - 4 ? 'critical' : 'warning';
    alerts.push({
      metric: 'spo2',
      label: 'Blood Oxygen (SpO2)',
      unit: '%',
      value: spo2,
      min: thresholds.spo2.min,
      max: thresholds.spo2.max,
      severity,
    });
  }

  return alerts;
};

export const processSensorReading = async (
  input: ProcessReadingInput
): Promise<{ reading: ISensorReading; alerts: IAlert[] }> => {
  const { patient, deviceId, isDemo } = input;
  const heartRate = Math.round(input.heartRate);
  const temperature = Number(input.temperature.toFixed(1));
  const spo2 = Math.round(input.spo2);
  const recordedAt = input.recordedAt || new Date();

  const reading = await SensorReading.create({
    patientId: patient._id,
    patientCode: patient.patientCode,
    deviceId: deviceId.toUpperCase(),
    heartRate,
    temperature,
    spo2,
    isDemo,
    recordedAt,
  });

  const violations = evaluateThresholds(patient, heartRate, temperature, spo2);
  const createdAlerts: IAlert[] = [];

  for (const v of violations) {
    const direction = v.value < v.min ? 'below' : 'above';
    const prefix = isDemo ? '[DEMO DATA] ' : '';
    const title = `${prefix}${v.label} ${direction} configured range`;
    const message = `${prefix}${v.label} reading of ${v.value} ${v.unit} for ${patient.name} (${patient.patientCode}) is ${direction} the configured range (${v.min}–${v.max} ${v.unit}). ${DISCLAIMER_NOTE}`;

    const alert = await Alert.create({
      patientId: patient._id,
      patientCode: patient.patientCode,
      patientName: patient.name,
      deviceId: deviceId.toUpperCase(),
      metric: v.metric,
      value: v.value,
      thresholdMin: v.min,
      thresholdMax: v.max,
      severity: v.severity,
      title,
      message,
      isDemo,
    });
    createdAlerts.push(alert);
  }

  patient.lastReadingAt = recordedAt;
  patient.monitoringStatus = createdAlerts.length > 0 ? 'attention' : 'stable';
  await patient.save();

  const device = await Device.findOne({ deviceId: deviceId.toUpperCase() });
  if (device && !isDemo) {
    device.lastSeenAt = recordedAt;
    device.status = 'online';
    await device.save();

    emitToPatientAudience(patient, 'device:status', {
      deviceId: device.deviceId,
      patientId: patient._id.toString(),
      patientCode: patient.patientCode,
      status: 'online',
      lastSeenAt: recordedAt.toISOString(),
    });
  }

  const readingPayload = {
    _id: reading._id.toString(),
    patientId: patient._id.toString(),
    patientCode: patient.patientCode,
    patientName: patient.name,
    deviceId: reading.deviceId,
    heartRate: reading.heartRate,
    temperature: reading.temperature,
    spo2: reading.spo2,
    isDemo: reading.isDemo,
    recordedAt: reading.recordedAt.toISOString(),
    monitoringStatus: patient.monitoringStatus,
  };

  emitToPatientAudience(patient, 'sensor:reading', readingPayload);

  for (const alert of createdAlerts) {
    emitToPatientAudience(patient, 'alert:new', {
      _id: alert._id.toString(),
      patientId: patient._id.toString(),
      patientCode: alert.patientCode,
      patientName: alert.patientName,
      deviceId: alert.deviceId,
      metric: alert.metric,
      value: alert.value,
      thresholdMin: alert.thresholdMin,
      thresholdMax: alert.thresholdMax,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      isRead: alert.isRead,
      acknowledged: alert.acknowledged,
      isDemo: alert.isDemo,
      createdAt: alert.createdAt.toISOString(),
    });
  }

  return { reading, alerts: createdAlerts };
};
