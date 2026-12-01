import { useState } from 'react';
import { MessageCircle, ShieldCheck, Sparkles, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { saveSession } = useAuth();
  const navigate = useNavigate();
  const isRegister = mode === 'register';

  async function handleSubmit(event) {
    event.preventDefault();
    if (isRegister && name.trim().length < 2) return toast.error('Please enter your name.');
    if (password.length < 8) return toast.error('Password must be at least 8 characters.');
    setSubmitting(true);
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const { data } = await api.post(endpoint, isRegister ? { name, email, password } : { email, password });
      saveSession(data);
      toast.success(isRegister ? 'Your account is ready!' : 'Welcome back!');
      navigate('/chat', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="visual-orb orb-one" /><div className="visual-orb orb-two" />
        <div className="visual-content">
          <div className="brand-lockup"><div className="brand-mark"><MessageCircle size={25} strokeWidth={2.4} /></div><span>pulse<span className="brand-light">chat</span></span></div>
          <div className="visual-copy">
            <div className="eyebrow"><Sparkles size={14} /> YOUR SPACE TO CONNECT</div>
            <h1>Good conversations<br /><span>move us forward.</span></h1>
            <p>A calmer, closer way to keep up with your people. Make every message feel meaningful.</p>
          </div>
          <div className="floating-message message-a"><div className="mini-avatar purple">A</div><div><b>Alex Morgan</b><span>That sounds like a plan ✨</span></div><small>now</small></div>
          <div className="floating-message message-b"><div className="mini-avatar mint">J</div><div><b>Jordan Lee</b><span>Sent you a message</span></div><div className="mini-unread">2</div></div>
          <div className="visual-footer"><span><ShieldCheck size={15} /> Private conversations</span><span>Made for your everyday</span></div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><div className="brand-mark"><MessageCircle size={22} /></div><span>pulse<span className="brand-light">chat</span></span></div>
          <div className="auth-heading">
            <span className="auth-kicker">{isRegister ? 'LET’S GET YOU STARTED' : 'WELCOME BACK'}</span>
            <h2>{isRegister ? 'Create your account' : 'Sign in to PulseChat'}</h2>
            <p>{isRegister ? 'A few details and you’re ready to connect.' : 'Your conversations are right where you left them.'}</p>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && <label className="field-label">Full name<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Priya Sharma" maxLength={40} required /></label>}
            <label className="field-label">Email address<div className="input-with-icon"><span>@</span><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></div></label>
            <label className="field-label">Password<div className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /><button type="button" className="icon-button password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
            <button className="primary-button auth-submit" type="submit" disabled={submitting}>{submitting ? <span className="spinner" /> : <>{isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></>}</button>
          </form>
          <div className="auth-switch">{isRegister ? 'Already have an account?' : 'New to PulseChat?'} <button onClick={() => setMode(isRegister ? 'login' : 'register')}>{isRegister ? 'Sign in' : 'Create an account'}</button></div>
          <div className="auth-note"><ShieldCheck size={15} /> Your password is securely encrypted.</div>
        </div>
      </section>
    </main>
  );
}
