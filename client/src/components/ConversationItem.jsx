import { format, isToday, isYesterday } from 'date-fns';
import { CheckCheck } from 'lucide-react';
import Avatar from './Avatar.jsx';

function timeLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'dd/MM/yy');
}

export default function ConversationItem({ conversation, currentUser, active, unread = 0, onClick }) {
  const other = conversation.participants?.find(person => String(person._id) !== String(currentUser._id)) || conversation.participants?.[0];
  const latest = conversation.lastMessage;
  const mine = latest?.sender && String(latest.sender._id || latest.sender) === String(currentUser._id);
  return (
    <button className={`conversation-item ${active ? 'active' : ''}`} onClick={onClick}>
      <Avatar user={other} size="lg" showStatus />
      <span className="conversation-copy">
        <span className="conversation-topline"><b>{other?.name || 'New conversation'}</b><time>{timeLabel(latest?.createdAt || conversation.updatedAt)}</time></span>
        <span className="conversation-bottomline">
          <span className="last-message">{latest ? <>{mine && <CheckCheck size={13} className="last-check" />} {latest.content}</> : 'Start a conversation'}</span>
          {unread > 0 && <span className="unread-count">{unread > 9 ? '9+' : unread}</span>}
        </span>
      </span>
    </button>
  );
}
