import { Patient } from '../models/Patient';
import { processSensorReading } from './telemetryService';
import { emitToPatientAudience } from './socketService';

type EpisodeType = 'none' | 'hr_high' | 'temp_high' | 'spo2_low';

interface DemoSession {
  patientId: string;
  patientCode: string;
  deviceId: string;
  heartRate: number;
  temperature: number;
  spo2: number;
  tickCount: number;
  episodeType: EpisodeType;
  episodeTicksRemaining: number;
  timer: NodeJS.Timeout;
}

const activeSessions = new Map<string, DemoSession>();

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const nextVitals = (session: DemoSession) => {
  session.tickCount += 1;

  // Trigger a realistic abnormal episode on tick 4 (quick feedback) and periodically every 12 ticks
  if (
    session.episodeTicksRemaining === 0 &&
    (session.tickCount === 4 || (session.tickCount > 4 && session.tickCount % 12 === 0))
  ) {
    const episodes: EpisodeType[] = ['hr_high', 'temp_high', 'spo2_low'];
    session.episodeType =
      episodes[Math.floor(session.tickCount / 4) % episodes.length];
    session.episodeTicksRemaining = 3;
  }

  if (session.episodeTicksRemaining > 0) {
    session.episodeTicksRemaining -= 1;
    if (session.episodeType === 'hr_high') {
      session.heartRate = clamp(
        session.heartRate + (132 - session.heartRate) * 0.65 + (Math.random() * 4 - 2),
        122,
        142
      );
      session.temperature = clamp(session.temperature + (Math.random() * 0.2 - 0.1), 36.4, 37.3);
      session.spo2 = clamp(session.spo2 + (Math.random() * 1.2 - 0.6), 95, 99);
    } else if (session.episodeType === 'temp_high') {
      session.temperature = clamp(
        session.temperature + (38.4 - session.temperature) * 0.7 + (Math.random() * 0.2 - 0.1),
        38.1,
        38.9
      );
      session.heartRate = clamp(session.heartRate + 4 + (Math.random() * 4 - 2), 82, 108);
      session.spo2 = clamp(session.spo2 + (Math.random() * 1 - 0.5), 95, 99);
    } else if (session.episodeType === 'spo2_low') {
      session.spo2 = clamp(
        session.spo2 + (89 - session.spo2) * 0.75 + (Math.random() * 1 - 0.5),
        87,
        91
      );
      session.heartRate = clamp(session.heartRate + 3 + (Math.random() * 4 - 2), 84, 112);
      session.temperature = clamp(session.temperature + (Math.random() * 0.2 - 0.1), 36.4, 37.2);
    }
    if (session.episodeTicksRemaining === 0) {
      session.episodeType = 'none';
    }
  } else {
    // Smooth recovery toward healthy physiological baseline
    session.heartRate = clamp(
      session.heartRate + (76 - session.heartRate) * 0.35 + (Math.random() * 5 - 2.5),
      64,
      92
    );
    session.temperature = clamp(
      session.temperature + (36.7 - session.temperature) * 0.35 + (Math.random() * 0.2 - 0.1),
      36.2,
      37.2
    );
    session.spo2 = clamp(
      session.spo2 + (98 - session.spo2) * 0.4 + (Math.random() * 1.4 - 0.7),
      95,
      100
    );
  }

  return {
    heartRate: Math.round(session.heartRate),
    temperature: Number(session.temperature.toFixed(1)),
    spo2: Math.round(session.spo2),
  };
};

const emitTick = async (patientId: string): Promise<void> => {
  const session = activeSessions.get(patientId);
  if (!session) return;

  try {
    const patient = await Patient.findById(patientId);
    if (!patient) {
      stopDemoForPatient(patientId);
      return;
    }

    const vitals = nextVitals(session);
    await processSensorReading({
      patient,
      deviceId: session.deviceId,
      heartRate: vitals.heartRate,
      temperature: vitals.temperature,
      spo2: vitals.spo2,
      isDemo: true,
    });
  } catch (err) {
    console.error(`[DemoSimulator] Error emitting tick for ${patientId}:`, err);
  }
};

export const startDemoForPatient = async (patientId: string) => {
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new Error('Patient not found for demo simulation');
  }

  const key = patient._id.toString();
  if (activeSessions.has(key)) {
    return {
      patientId: key,
      patientCode: patient.patientCode,
      active: true,
      alreadyRunning: true,
    };
  }

  const session: DemoSession = {
    patientId: key,
    patientCode: patient.patientCode,
    deviceId: patient.deviceId || 'ESP32_DEMO',
    heartRate: 76,
    temperature: 36.7,
    spo2: 98,
    tickCount: 0,
    episodeType: 'none',
    episodeTicksRemaining: 0,
    timer: setInterval(() => {
      void emitTick(key);
    }, 2000),
  };

  activeSessions.set(key, session);
  emitToPatientAudience(patient, 'demo:status', {
    patientId: key,
    patientCode: patient.patientCode,
    active: true,
  });

  // Emit first reading immediately so the user sees instant response
  void emitTick(key);

  return {
    patientId: key,
    patientCode: patient.patientCode,
    active: true,
    alreadyRunning: false,
  };
};

export const stopDemoForPatient = async (patientId: string) => {
  const session = activeSessions.get(patientId);
  if (session) {
    clearInterval(session.timer);
    activeSessions.delete(patientId);

    const patient = await Patient.findById(patientId);
    if (patient) {
      emitToPatientAudience(patient, 'demo:status', {
        patientId,
        patientCode: patient.patientCode,
        active: false,
      });
    }
  }

  return {
    patientId,
    active: false,
  };
};

export const getActiveDemoPatientIds = (): string[] => Array.from(activeSessions.keys());

export const isDemoActiveForPatient = (patientId: string): boolean =>
  activeSessions.has(patientId);

export const stopAllDemos = (): void => {
  for (const [, session] of activeSessions) {
    clearInterval(session.timer);
  }
  activeSessions.clear();
};
