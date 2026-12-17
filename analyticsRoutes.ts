import { Router } from 'express';
import {
  getAnalyticsSummary,
  exportAnalyticsCsv,
} from '../controllers/analyticsController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/summary', getAnalyticsSummary);
router.get('/export/csv', exportAnalyticsCsv);

export default router;
