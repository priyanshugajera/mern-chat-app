import { MessageCircle } from 'lucide-react';

export default function LoadingScreen() {
  return <div className="loading-screen"><div className="brand-mark"><MessageCircle size={24} /></div><span>Getting things ready…</span></div>;
}
