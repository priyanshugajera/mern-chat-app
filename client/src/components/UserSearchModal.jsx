import { useEffect, useState } from 'react';
import { Search, X, MessageCircle, LoaderCircle, UserRoundSearch } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api.js';
import Avatar from './Avatar.jsx';

export default function UserSearchModal({ onClose, onStartChat }) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startingId, setStartingId] = useState(null);

  useEffect(() => {
    const onEscape = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [onClose]);

  useEffect(() => {
    if (query.trim().length < 2) { setUsers([]); setLoading(false); return undefined; }
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/users/search', { params: { q: query.trim() } });
        if (active) setUsers(data.users || []);
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || 'Could not search people.');
      } finally { if (active) setLoading(false); }
    }, 280);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);

  async function selectUser(user) {
    setStartingId(user._id);
    try { await onStartChat(user); onClose(); }
    catch (error) { toast.error(error.response?.data?.message || 'Could not start this chat.'); }
    finally { setStartingId(null); }
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="search-modal" role="dialog" aria-modal="true" aria-labelledby="search-title">
        <div className="modal-heading"><div><span className="auth-kicker">FIND YOUR PEOPLE</span><h3 id="search-title">New conversation</h3></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <div className="modal-search"><Search size={18} /><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name or email…" /><kbd>ESC</kbd></div>
        <div className="search-results">
          {loading && <div className="search-state"><LoaderCircle className="spin" size={22} /> Searching people…</div>}
          {!loading && query.trim().length < 2 && <div className="search-state"><UserRoundSearch size={27} /><b>Find someone on PulseChat</b><span>Type at least 2 characters to search.</span></div>}
          {!loading && query.trim().length >= 2 && users.length === 0 && <div className="search-state"><UserRoundSearch size={27} /><b>No people found</b><span>Try a different name or email address.</span></div>}
          {users.map(user => <button className="search-user" key={user._id} onClick={() => selectUser(user)} disabled={Boolean(startingId)}><Avatar user={user} size="md" showStatus /><span className="search-user-copy"><b>{user.name}</b><small>{user.email}</small></span><span className="start-chat-icon">{startingId === user._id ? <LoaderCircle size={18} className="spin" /> : <MessageCircle size={18} />}</span></button>)}
        </div>
        <div className="modal-footnote">Only PulseChat members appear in search.</div>
      </section>
    </div>
  );
}
