import { Router } from 'express';
import {
  getDemoStatus,
  startDemoMonitoring,
  stopDemoMonitoring,
  demoToggleSchema,
} from '../controllers/demoController';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.use(authenticate);
router.get('/status', getDemoStatus);
router.post('/start', validateBody(demoToggleSchema), startDemoMonitoring);
router.post('/stop', validateBody(demoToggleSchema), stopDemoMonitoring);

export default router;
