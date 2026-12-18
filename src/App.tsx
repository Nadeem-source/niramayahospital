import { useEffect } from 'react';
import { AIAssistantWidget } from './components/AIAssistantWidget';
import { EmergencyModal } from './components/EmergencyModal';
import { Footer } from './components/Footer';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { UIProvider, useUI } from './context/UIContext';
import { RouterProvider, useRouter } from './hooks/useRouter';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { BlogPage } from './pages/BlogPage';
import { BookingPage } from './pages/BookingPage';
import { ContactPage } from './pages/ContactPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { DoctorsPage } from './pages/DoctorsPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { PortalAuthPage } from './pages/PortalAuthPage';
import { SetupDocsPage } from './pages/SetupDocsPage';

function AppShell() {
  const { route } = useRouter();
  const { mapsQuotaExceeded, setMapsQuotaExceeded } = useUI();

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, [setMapsQuotaExceeded]);

  const path = route.path;
  const isWorkspaceRoute =
    path === '/portal/patient' || path === '/portal/doctor' || path === '/portal/admin';
  const showAssistant = path !== '/portal/doctor' && path !== '/portal/admin';

  let page;
  switch (path) {
    case '/doctors':
      page = <DoctorsPage />;
      break;
    case '/departments':
      page = <DepartmentsPage />;
      break;
    case '/book':
      page = <BookingPage />;
      break;
    case '/about':
      page = <AboutPage />;
      break;
    case '/contact':
      page = <ContactPage />;
      break;
    case '/blog':
      page = <BlogPage />;
      break;
    case '/faq':
      page = <FaqPage />;
      break;
    case '/privacy':
      page = <LegalPage type="privacy" />;
      break;
    case '/terms':
      page = <LegalPage type="terms" />;
      break;
    case '/disclaimer':
      page = <LegalPage type="disclaimer" />;
      break;
    case '/setup-docs':
      page = <SetupDocsPage />;
      break;
    case '/portal':
      page = <PortalAuthPage />;
      break;
    case '/portal/patient':
      page = <PatientDashboard />;
      break;
    case '/portal/doctor':
      page = <DoctorDashboard />;
      break;
    case '/portal/admin':
      page = <AdminDashboard />;
      break;
    case '/':
    default:
      page = <HomePage />;
      break;
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar />
      <main className="flex-1">{page}</main>
      {!isWorkspaceRoute && <Footer />}

      <EmergencyModal />
      <GlobalSearchModal />
      {showAssistant && <AIAssistantWidget />}
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <HospitalProvider>
          <UIProvider>
            <AppShell />
          </UIProvider>
        </HospitalProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
