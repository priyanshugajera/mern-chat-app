import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { Toaster } from 'react-hot-toast';
import AuthPage from './pages/AuthPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3200, style: { borderRadius: '12px', fontSize: '13px' } }} />
      <Routes>
      <Route path="/login" element={user ? <Navigate to="/chat" replace /> : <AuthPage />} />
      <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
      <Route path="/" element={<Navigate to={user ? '/chat' : '/login'} replace />} />
      <Route path="*" element={<Navigate to={user ? '/chat' : '/login'} replace />} />
      </Routes>
    </>
  );
}
