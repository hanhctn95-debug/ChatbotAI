import { useEffect, useState } from 'react';
import AuthPage from './auth/AuthPage';
import ChatPage from './chat/ChatPage';
import HomePage from './catalog/HomePage';
import ProductDetailPage from './catalog/ProductDetailPage';
import StoreLayout from './layouts/StoreLayout';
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
      <Route path="/" element={<StoreLayout />}>
        <Route index element={<HomePage />} />
        <Route path="products/:productCode" element={<ProductDetailPage/>} />
      </Route>
      <Route path="/chat" element={chat} />
      <Route path="/chat/:conversationId" element={chat} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App
