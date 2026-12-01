import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';

const connectedUsers = new Map();

export function configureSockets(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(decoded.id);
      next();
    } catch {
      next(new Error('Invalid socket session'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    const count = connectedUsers.get(userId) || 0;
    connectedUsers.set(userId, count + 1);
    socket.join(`user:${userId}`);
    User.findByIdAndUpdate(userId, { isOnline: true }).catch(() => {});
    io.emit('presence:update', { userId, isOnline: true });

    socket.on('conversation:join', async (conversationId) => {
      if (!conversationId) return;
      const allowed = await Conversation.exists({ _id: conversationId, participants: userId }).catch(() => false);
      if (allowed) socket.join(`conversation:${conversationId}`);
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });

    socket.on('message:send', async (payload = {}, ack = () => {}) => {
      try {
        const content = String(payload.content || '').trim();
        if (!content || content.length > 5000) return ack({ error: 'Message must contain 1–5,000 characters.' });
        const conversation = await Conversation.findOne({ _id: payload.conversationId, participants: userId });
        if (!conversation) return ack({ error: 'Conversation not found.' });

        const message = await Message.create({
          conversation: conversation._id,
          sender: userId,
          content,
          readBy: [userId],
        });
        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.createdAt;
        await conversation.save();
        const populated = await Message.findById(message._id)
          .populate('sender', 'name email avatar')
          .populate('readBy', 'name');
        let messageBroadcast = io.to(`conversation:${conversation._id}`);
        for (const participantId of conversation.participants) messageBroadcast = messageBroadcast.to(`user:${participantId}`);
        messageBroadcast.emit('message:new', populated);
        ack({ message: populated });
      } catch (error) {
        console.error('Socket message error:', error.message);
        ack({ error: 'Message could not be sent. Please try again.' });
      }
    });

    socket.on('typing:start', async ({ conversationId } = {}) => {
      if (!conversationId) return;
      const allowed = await Conversation.exists({ _id: conversationId, participants: userId }).catch(() => false);
      if (allowed) socket.to(`conversation:${conversationId}`).emit('typing:update', { conversationId, userId, isTyping: true });
    });

    socket.on('typing:stop', async ({ conversationId } = {}) => {
      if (!conversationId) return;
      const allowed = await Conversation.exists({ _id: conversationId, participants: userId }).catch(() => false);
      if (allowed) socket.to(`conversation:${conversationId}`).emit('typing:update', { conversationId, userId, isTyping: false });
    });

    socket.on('conversation:read', async ({ conversationId } = {}) => {
      if (!conversationId) return;
      const conversation = await Conversation.findOne({ _id: conversationId, participants: userId }).select('_id participants').catch(() => null);
      if (!conversation) return;
      await Message.updateMany(
        { conversation: conversationId, sender: { $ne: userId }, readBy: { $ne: userId } },
        { $addToSet: { readBy: userId } },
      ).catch(() => {});
      let readBroadcast = io.to(`conversation:${conversationId}`);
      for (const participantId of conversation.participants) readBroadcast = readBroadcast.to(`user:${participantId}`);
      readBroadcast.emit('message:read', { conversationId, userId });
    });

    socket.on('disconnect', async () => {
      const remaining = (connectedUsers.get(userId) || 1) - 1;
      if (remaining > 0) {
        connectedUsers.set(userId, remaining);
      } else {
        connectedUsers.delete(userId);
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() }).catch(() => {});
        io.emit('presence:update', { userId, isOnline: false, lastSeen: new Date() });
      }
    });
  });
}
