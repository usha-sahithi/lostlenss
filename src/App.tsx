import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './lib/auth';
import { ToastProvider } from './components/ToastHost';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Landing from './pages/Landing';
import HowItWorks from './pages/HowItWorks';
import About from './pages/About';
import Explore from './pages/Explore';
import ItemDetails from './pages/ItemDetails';
import SignIn from './pages/SignIn';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import DashboardLayout from './pages/dashboard/DashboardLayout';
import DashboardOverview from './pages/dashboard/Overview';
import ReportLost from './pages/dashboard/ReportLost';
import ReportFound from './pages/dashboard/ReportFound';
import MyReports from './pages/dashboard/MyReports';
import Matches from './pages/dashboard/Matches';
import VerificationCenter from './pages/dashboard/VerificationCenter';
import Notifications from './pages/dashboard/Notifications';
import RecoveryTracker from './pages/dashboard/RecoveryTracker';
import ProfilePage from './pages/dashboard/Profile';
import AdminDashboard from './pages/dashboard/Admin';
import { Spinner } from './components/ui';
import type { ReactNode } from 'react';

function PageShell({ children, footer = true }: { children: ReactNode; footer?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      {footer && <Footer />}
    </div>
  );
}

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice/40">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }
  if (!user) {
    return (
      <PageShell>
        <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
          <h1 className="text-2xl font-extrabold text-navy">Please sign in</h1>
          <p className="mt-2 text-sm text-ink/70">
            You need an account to access this page. It only takes a moment to create one.
          </p>
          <div className="mt-6 flex gap-3">
            <a href="/signin" className="btn-secondary">Sign In</a>
            <a href="/register" className="btn-primary">Create Account</a>
          </div>
        </div>
      </PageShell>
    );
  }
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={<PageShell><Landing /></PageShell>} />
          <Route path="/how-it-works" element={<PageShell><HowItWorks /></PageShell>} />
          <Route path="/about" element={<PageShell><About /></PageShell>} />
          <Route path="/explore" element={<PageShell><Explore /></PageShell>} />
          <Route path="/items/:id" element={<PageShell><ItemDetails /></PageShell>} />
          <Route path="/signin" element={<PageShell><SignIn /></PageShell>} />
          <Route path="/register" element={<PageShell><Register /></PageShell>} />
          <Route path="/forgot-password" element={<PageShell><ForgotPassword /></PageShell>} />
          <Route
            path="/dashboard"
            element={
              <Protected>
                <DashboardLayout />
              </Protected>
            }
          >
            <Route index element={<DashboardOverview />} />
            <Route path="report-lost" element={<ReportLost />} />
            <Route path="report-found" element={<ReportFound />} />
            <Route path="my-reports" element={<MyReports />} />
            <Route path="matches" element={<Matches />} />
            <Route path="verification" element={<VerificationCenter />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="recovery" element={<RecoveryTracker />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="admin" element={<AdminDashboard />} />
          </Route>
          <Route
            path="*"
            element={
              <PageShell>
                <div className="mx-auto max-w-md px-4 py-24 text-center">
                  <p className="text-6xl font-extrabold text-soft">404</p>
                  <h1 className="mt-4 text-2xl font-extrabold text-navy">Page not found</h1>
                  <p className="mt-2 text-sm text-ink/70">The page you're looking for doesn't exist or has moved.</p>
                  <div className="mt-6 flex justify-center gap-3">
                    <a href="/" className="btn-primary">Go Home</a>
                    <a href="/explore" className="btn-secondary">Explore Items</a>
                  </div>
                </div>
              </PageShell>
            }
          />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AnimatedRoutes />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
