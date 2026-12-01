import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  createDirectConversation, getConversations, getMessages, markConversationRead, sendMessage,
} from '../controllers/conversationController.js';

const router = Router();
router.use(protect);
router.get('/conversations', getConversations);
router.post('/conversations/:userId', createDirectConversation);
router.get('/messages/:conversationId', getMessages);
router.post('/messages/:conversationId', sendMessage);
router.patch('/messages/:conversationId/read', markConversationRead);
export default router;
