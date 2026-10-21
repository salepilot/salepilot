import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { SubscriptionProvider } from './context/SubscriptionContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Conversations } from './pages/Conversations';
import { Bots } from './pages/Bots';
import { BotConfigDetail } from './pages/BotConfigDetail';
import { Catalog } from './pages/Catalog';
import { SubscriptionPage } from './pages/Subscription';
import { HelpPage } from './pages/Help';
import { Settings } from './pages/Settings';
import { TeamManagement } from './pages/TeamManagement';
import { AppHealth } from './pages/AppHealth';
import { Login } from './pages/Login';
import { Register } from './pages/Register';

export default function App() {
  return (
    <AppProvider>
      <ThemeProvider>
        <SubscriptionProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/" element={<ProtectedRoute allowedRoles={['admin', 'manager', 'viewer']}><Layout /></ProtectedRoute>}>
                  <Route index element={<Dashboard />} />
                  <Route path="conversations" element={<Conversations />} />
                  <Route path="bots" element={<ProtectedRoute allowedRoles={['admin', 'manager']}><Bots /></ProtectedRoute>} />
                  <Route path="bots/config" element={<ProtectedRoute allowedRoles={['admin']}><BotConfigDetail /></ProtectedRoute>} />
                  <Route path="catalog" element={<Catalog />} />
                  <Route path="subscription" element={<SubscriptionPage />} />
                  <Route path="help" element={<HelpPage />} />
                  <Route path="settings" element={<ProtectedRoute allowedRoles={['admin']}><Settings /></ProtectedRoute>} />
                  <Route path="team" element={<ProtectedRoute allowedRoles={['admin']}><TeamManagement /></ProtectedRoute>} />
                  <Route path="health" element={<ProtectedRoute allowedRoles={['admin']}><AppHealth /></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </SubscriptionProvider>
      </ThemeProvider>
    </AppProvider>
  );
}
