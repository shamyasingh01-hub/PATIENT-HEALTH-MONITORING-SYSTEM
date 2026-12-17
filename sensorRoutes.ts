import { Router } from 'express';
import {
  ingestSensorData,
  ingestSensorDataSchema,
  getPatientReadings,
} from '../controllers/sensorController';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { deviceRateLimiter } from '../middleware/rateLimiters';

const router = Router();

// ESP32 hardware ingestion endpoint
router.post(
  '/',
  deviceRateLimiter,
  validateBody(ingestSensorDataSchema),
  ingestSensorData
);

// Authenticated patient vital history endpoint
router.get('/patient/:patientId', authenticate, getPatientReadings);

export default router;
