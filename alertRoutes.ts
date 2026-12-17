import { Router } from 'express';
import {
  listAlerts,
  markAlertRead,
  acknowledgeAlert,
  markAllAlertsRead,
} from '../controllers/alertController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/', listAlerts);
router.post('/mark-all-read', markAllAlertsRead);
router.patch('/:id/read', markAlertRead);
router.patch('/:id/acknowledge', acknowledgeAlert);

export default router;
