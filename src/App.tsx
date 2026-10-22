import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { SubscriptionProvider } from './context/SubscriptionContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Skeleton } from './components/ui/Skeleton';

const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Conversations = lazy(() => import('./pages/Conversations').then(m => ({ default: m.Conversations })));
const Bots = lazy(() => import('./pages/Bots').then(m => ({ default: m.Bots })));
const BotConfigDetail = lazy(() => import('./pages/BotConfigDetail').then(m => ({ default: m.BotConfigDetail })));
const Catalog = lazy(() => import('./pages/Catalog').then(m => ({ default: m.Catalog })));
const SubscriptionPage = lazy(() => import('./pages/Subscription').then(m => ({ default: m.SubscriptionPage })));
const HelpPage = lazy(() => import('./pages/Help').then(m => ({ default: m.HelpPage })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const TeamManagement = lazy(() => import('./pages/TeamManagement').then(m => ({ default: m.TeamManagement })));
const AppHealth = lazy(() => import('./pages/AppHealth').then(m => ({ default: m.AppHealth })));
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Register').then(m => ({ default: m.Register })));

const PageLoader = () => (
  <div className="p-8 space-y-4 max-w-4xl mx-auto">
    <Skeleton className="h-8 w-48 rounded-xl" />
    <Skeleton className="h-64 w-full rounded-2xl" />
  </div>
);

export default function App() {
  return (
    <AppProvider>
      <ThemeProvider>
        <SubscriptionProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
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
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </SubscriptionProvider>
      </ThemeProvider>
    </AppProvider>
  );
}
