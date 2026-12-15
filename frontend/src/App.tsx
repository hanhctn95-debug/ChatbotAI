import { useEffect, useState } from 'react';
import AuthPage from './components/AuthPage';
import ChatPage from './components/ChatPage';
import CatalogPage from './catalog/CatalogPage';
import { Navigate, Route, Routes } from 'react-router';

function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("access_token"));
  useEffect(() => {
    const handleExpired = () => {
      setToken(null)
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])
  const chat = token
    ? <ChatPage onLogoutSuccess={setToken} />
    : <AuthPage onLoginSuccess={setToken} />;

  return (
    <Routes>
      <Route path="/" element={<CatalogPage />} />
      <Route path="/chat" element={chat} />
      <Route path="/chat/:conversationId" element={chat} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App
