import { Router } from 'express';
import { getAdmins, getAdminById, createAdmin, updateAdmin, deleteAdmin, getAdminActivityLogs, getDashboardStats } from '../controllers/adminController';
import { drawLotteryWinner } from '../controllers/donorController';

const router = Router();

router.post('/lottery/draw', drawLotteryWinner); // New Lottery Route

router.get('/', getAdmins);
// ... existing routes ...
router.get('/dashboard-stats', getDashboardStats);
router.get('/activity-logs', getAdminActivityLogs);
router.get('/:id', getAdminById);
router.post('/', createAdmin);
router.put('/:id', updateAdmin);
router.delete('/:id', deleteAdmin);

export default router;
