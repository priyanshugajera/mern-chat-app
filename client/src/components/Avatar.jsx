export default function Avatar({ user, size = 'md', showStatus = false, className = '' }) {
  const name = user?.name || 'User';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return (
    <div className={`avatar avatar-${size} ${className}`} aria-label={name}>
      {user?.avatar ? <img src={user.avatar} alt={name} /> : <span>{initials || 'U'}</span>}
      {showStatus && <i className={`presence-dot ${user?.isOnline ? 'online' : ''}`} />}
    </div>
  );
}
