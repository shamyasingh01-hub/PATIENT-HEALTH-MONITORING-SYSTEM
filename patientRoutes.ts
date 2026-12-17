import { Router } from 'express';
import {
  listDoctors,
  listPatients,
  getPatientDetail,
  createPatient,
  updatePatient,
  updatePatientThresholds,
  deletePatient,
  createPatientSchema,
  updatePatientSchema,
  updateThresholdsSchema,
} from '../controllers/patientController';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.use(authenticate);

router.get('/doctors/list', listDoctors);
router.get('/', listPatients);
router.get('/:id', getPatientDetail);
router.post(
  '/',
  authorize('admin', 'doctor'),
  validateBody(createPatientSchema),
  createPatient
);
router.patch('/:id', validateBody(updatePatientSchema), updatePatient);
router.patch(
  '/:id/thresholds',
  authorize('admin', 'doctor'),
  validateBody(updateThresholdsSchema),
  updatePatientThresholds
);
router.delete('/:id', authorize('admin', 'doctor'), deletePatient);

export default router;
