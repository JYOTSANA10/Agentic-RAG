import Account from './pages/Account';
import {useLocation} from 'react-router-dom';
import {useEffect} from 'react';
import Home from './pages/Home';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ChatPage from './pages/ChatPage';
import AdminPage from './pages/AdminPage';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  return token ? <>{children}</> : <Navigate to="/login" replace />;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  if (user?.role !== 'admin') return <Navigate to="/chat" replace />;
  return <>{children}</>;
}

function Title(){
  const {pathname}=useLocation();
  useEffect(()=>{document.title=({login:'Sign in',register:'Register',admin:'Administration',profile:'Profile',forgot:'Reset password',chat:'IT support'} as Record<string,string>)[pathname.split('/')[1]] ? pathname.split('/')[1].replace(/^./,c=>c.toUpperCase())+' · Sentinel':'Sentinel IT Copilot';},[pathname]);
  return null;
}
export default function App() {
  return (
    <BrowserRouter>
      <Title/>
      <Routes>
        <Route path="/forgot" element={<Account/>}/>
        <Route path="/profile" element={<PrivateRoute><Account profile/></PrivateRoute>}/>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/chat" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
        <Route path="/chat/:conversationId" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
        <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
        <Route path="/" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}
