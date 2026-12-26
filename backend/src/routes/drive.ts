import { Router } from 'express';
import { getDriveConfig, updateDriveConfig, uploadRecording, linkDriveRecording } from '../controllers/driveController';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/roles';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/config', getDriveConfig);
router.put('/config', updateDriveConfig);
router.post('/upload-recording', uploadRecording);
router.post('/link-recording', linkDriveRecording);

export default router;
