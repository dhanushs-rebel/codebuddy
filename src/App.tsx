import { useCallback, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ToastProvider, Spinner } from './components/ui';
import { Layout, readPageFromHash, type PageId } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { PlatformsPage } from './pages/PlatformsPage';
import { CodingBasicsPage } from './pages/CodingBasicsPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { ReminderSettingsPage } from './pages/ReminderSettingsPage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';

function AuthenticatedApp() {
  const { loading, user, needsEmailVerification } = useAuth();
  const [page, setPage] = useState<PageId>(readPageFromHash);
  const onNavigate = useCallback((p: PageId) => setPage(p), []);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner label="Opening CodeBuddy…" /></div>;
  if (!user || needsEmailVerification) return <AuthPage />;

  return (
    <NotificationProvider>
      <Layout page={page} onNavigate={onNavigate}>
        {page === 'dashboard' && <Dashboard onNavigate={onNavigate} />}
        {page === 'platforms' && <PlatformsPage />}
        {page === 'basics' && <CodingBasicsPage />}
        {page === 'certificates' && <CertificatesPage />}
        {page === 'reminders' && <ReminderSettingsPage />}
        {page === 'account' && <AccountSettingsPage />}
      </Layout>
    </NotificationProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
