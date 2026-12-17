import { Router } from 'express';
import {
  getAdminStats,
  listUsers,
  toggleUserStatus,
  listDevices,
  createDevice,
  rotateDeviceKey,
  updateDevice,
  createDeviceSchema,
  updateDeviceSchema,
} from '../controllers/adminController';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.use(authenticate, authorize('admin'));
router.get('/stats', getAdminStats);
router.get('/users', listUsers);
router.patch('/users/:id/status', toggleUserStatus);
router.get('/devices', listDevices);
router.post('/devices', validateBody(createDeviceSchema), createDevice);
router.post('/devices/:id/rotate-key', rotateDeviceKey);
router.patch('/devices/:id', validateBody(updateDeviceSchema), updateDevice);

export default router;
