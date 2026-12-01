import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { searchUsers, updateProfile } from '../controllers/userController.js';

const router = Router();
router.use(protect);
router.get('/search', searchUsers);
router.patch('/profile', updateProfile);
export default router;
