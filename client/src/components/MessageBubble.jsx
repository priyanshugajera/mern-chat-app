import { Check, CheckCheck } from 'lucide-react';
import { format } from 'date-fns';

export default function MessageBubble({ message, mine, currentUserId }) {
  const readByOther = (message.readBy || []).some(person => String(person._id || person) !== String(currentUserId));
  return (
    <div className={`message-row ${mine ? 'mine' : 'theirs'}`}>
      <div className="message-bubble">
        <p>{message.content}</p>
        <span className="message-meta">{format(new Date(message.createdAt), 'h:mm a')}{mine && (readByOther ? <CheckCheck size={14} className="read-check read" /> : <Check size={14} className="read-check" />)}</span>
      </div>
    </div>
  );
}
