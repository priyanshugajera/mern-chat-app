import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';

const conversationPopulate = [
  { path: 'participants', select: 'name email avatar about isOnline lastSeen' },
  { path: 'lastMessage', select: 'content sender createdAt readBy' },
];

export async function getConversations(req, res, next) {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate(conversationPopulate)
      .sort({ lastMessageAt: -1, updatedAt: -1 });
    const conversationIds = conversations.map(item => item._id);
    const unreadRows = conversationIds.length ? await Message.aggregate([
      { $match: { conversation: { $in: conversationIds }, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } } },
      { $group: { _id: '$conversation', count: { $sum: 1 } } },
    ]) : [];
    const unreadCounts = Object.fromEntries(unreadRows.map(row => [String(row._id), row.count]));
    res.json({ conversations, unreadCounts });
  } catch (error) { next(error); }
}

export async function createDirectConversation(req, res, next) {
  try {
    const otherUserId = req.params.userId;
    if (String(otherUserId) === String(req.user._id)) return res.status(400).json({ message: 'You cannot start a chat with yourself.' });
    const otherUser = await User.findById(otherUserId);
    if (!otherUser) return res.status(404).json({ message: 'User not found.' });

    let conversation = await Conversation.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, otherUser._id], $size: 2 },
    }).populate(conversationPopulate);

    if (!conversation) {
      conversation = await Conversation.create({ participants: [req.user._id, otherUser._id] });
      conversation = await Conversation.findById(conversation._id).populate(conversationPopulate);
    }
    res.status(200).json({ conversation });
  } catch (error) { next(error); }
}

export async function getMessages(req, res, next) {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.conversationId, participants: req.user._id });
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });
    const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 100);
    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'name email avatar')
      .populate('readBy', 'name');
    res.json({ messages: messages.reverse() });
  } catch (error) { next(error); }
}

export async function sendMessage(req, res, next) {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.conversationId, participants: req.user._id });
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });
    const content = String(req.body?.content || '').trim();
    if (!content) return res.status(400).json({ message: 'Message cannot be empty.' });
    if (content.length > 5000) return res.status(400).json({ message: 'Message is too long (maximum 5,000 characters).' });

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      content,
      readBy: [req.user._id],
    });
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();
    const populated = await Message.findById(message._id)
      .populate('sender', 'name email avatar')
      .populate('readBy', 'name');

    const io = req.app.get('io');
    let messageBroadcast = io?.to(`conversation:${conversation._id}`);
    for (const participantId of conversation.participants) messageBroadcast = messageBroadcast?.to(`user:${participantId}`);
    messageBroadcast?.emit('message:new', populated);
    res.status(201).json({ message: populated });
  } catch (error) { next(error); }
}

export async function markConversationRead(req, res, next) {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.conversationId, participants: req.user._id });
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });
    await Message.updateMany(
      { conversation: conversation._id, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } },
    );
    let readBroadcast = req.app.get('io')?.to(`conversation:${conversation._id}`);
    for (const participantId of conversation.participants) readBroadcast = readBroadcast?.to(`user:${participantId}`);
    readBroadcast?.emit('message:read', { conversationId: String(conversation._id), userId: String(req.user._id) });
    res.json({ success: true });
  } catch (error) { next(error); }
}
