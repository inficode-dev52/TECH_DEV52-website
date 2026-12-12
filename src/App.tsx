import { lazy, Suspense, useState, type ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import SiteLayout from "./components/Layout";
import { Alert, Button, Card, SkeletonCard } from "./components/ui";
import CookieConsent from "./features/privacy/CookieConsent";
import { useAuth } from "./hooks/useAuth";
import { resendVerificationEmail, logout } from "./services/auth";

const HomePage = lazy(() => import("./pages/HomePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const FounderPage = lazy(() => import("./pages/FounderPage"));
const ServicesPage = lazy(() => import("./pages/ServicesPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const FaqPage = lazy(() => import("./pages/FaqPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const StatusPage = lazy(() => import("./pages/StatusPage"));
const SecurityPage = lazy(() => import("./pages/SecurityPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const CollectionPage = lazy(() => import("./features/projects/CollectionPage"));
const ProjectDetailPage = lazy(() => import("./features/projects/ProjectDetailPage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const ArticleDetailPage = lazy(() => import("./pages/ArticleDetailPage"));
const LoginPage = lazy(() => import("./features/auth/LoginPage"));
const SignupPage = lazy(() => import("./features/auth/SignupPage"));
const ForgotPasswordPage = lazy(() => import("./features/auth/ForgotPasswordPage"));
const GuardianConsentPage = lazy(() => import("./features/auth/GuardianConsentPage"));
const DashboardLayout = lazy(() => import("./features/users/DashboardLayout"));
const DashboardOverview = lazy(() => import("./features/users/DashboardOverview"));
const DashboardProfile = lazy(() => import("./features/users/DashboardProfile"));
const DashboardSecurity = lazy(() => import("./features/users/DashboardSecurity"));
const DashboardPrivacy = lazy(() => import("./features/users/DashboardPrivacy"));
const UserTicketsPage = lazy(() => import("./features/support/UserTicketsPage"));
const TicketDetailPage = lazy(() => import("./features/support/TicketDetailPage"));
const NewTicketPage = lazy(() => import("./features/support/NewTicketPage"));
const PrivacyCentrePage = lazy(() => import("./features/privacy/PrivacyCentrePage"));
const ClientPortalPage = lazy(() => import("./features/clients/ClientPortalPage"));
const AdminLayout = lazy(() => import("./features/admin/AdminLayout"));
const AdminOverview = lazy(() => import("./features/admin/AdminOverview"));
const AdminResourcePage = lazy(() => import("./features/admin/AdminResourcePage"));
const AdminUsersPage = lazy(() => import("./features/admin/AdminUsersPage"));
const AdminTicketsPage = lazy(() => import("./features/admin/AdminTicketsPage"));
const AdminConsentsPage = lazy(() => import("./features/admin/AdminConsentsPage"));
const AdminPrivacyRequestsPage = lazy(() => import("./features/admin/AdminPrivacyRequestsPage"));
const AdminSecurityPage = lazy(() => import("./features/admin/AdminSecurityPage"));
const AdminAuditPage = lazy(() => import("./features/admin/AdminAuditPage"));
const AdminContentPage = lazy(() => import("./features/admin/AdminContentPage"));
const AdminSettingsPage = lazy(() => import("./features/admin/AdminSettingsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function RouteFallback() {
  return (
    <div className="container section-tight grid grid-3" aria-busy="true">
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </div>
  );
}

function lazyEl(node: ReactNode): ReactNode {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

function VerificationRequiredPanel() {
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setResent(true);
    } catch {
      setError("The verification email could not be sent. Try again in a few minutes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container section-tight">
      <Card>
        <h1>Verify your email address</h1>
        <p className="muted">
          Protected account features are available only after your email address is verified. This is enforced on the
          trusted backend: sign-in events for unverified accounts are rejected outside of signup, email verification
          and password reset.
        </p>
        {resent ? <Alert tone="success">Verification email sent. Check your inbox and follow the link.</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="row">
          <Button onClick={resend} disabled={busy} className="btn btn-primary">
            {busy ? "Sending…" : "Resend verification email"}
          </Button>
          <Button variant="secondary" onClick={() => logout().catch(() => undefined)} className="btn btn-secondary">
            Sign out
          </Button>
        </div>
        <p className="small muted mt-1">
          After verifying, reload this page. If the status does not update, sign out and sign in again so a fresh
          token with the verified flag is issued.
        </p>
      </Card>
    </div>
  );
}

function RequireAuth({
  children,
  admin,
  contentOnly
}: {
  children: ReactNode;
  admin?: boolean;
  contentOnly?: boolean;
}) {
  const { user, loading, isAdmin, canManageContent, canManageTickets } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="container section-tight">
        <RouteFallback />
      </div>
    );
  }
  if (!user) {
    return <LoginPage redirectTo={location.pathname} embedded />;
  }
  if (!user.emailVerified) {
    return <VerificationRequiredPanel />;
  }
  if (admin && !isAdmin && !canManageContent && !canManageTickets) {
    return (
      <div className="container section">
        <h1>Access denied</h1>
        <p className="muted">
          This area requires a staff account. Authorization is verified through signed server-side claims —
          browser-side changes cannot grant access.
        </p>
      </div>
    );
  }
  if (contentOnly && !canManageContent) {
    return (
      <div className="container section">
        <h1>Access denied</h1>
        <p className="muted">This area requires content management permissions.</p>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={lazyEl(<HomePage />)} />
          <Route path="about" element={lazyEl(<AboutPage />)} />
          <Route path="founder" element={lazyEl(<FounderPage />)} />
          <Route path="services" element={lazyEl(<ServicesPage />)} />
          <Route path="contact" element={lazyEl(<ContactPage />)} />
          <Route path="faq" element={lazyEl(<FaqPage />)} />
          <Route path="help" element={lazyEl(<HelpPage />)} />
          <Route path="status" element={lazyEl(<StatusPage />)} />
          <Route path="security" element={lazyEl(<SecurityPage />)} />
          <Route path="privacy" element={lazyEl(<LegalPage slug="privacy" fallbackTitle="Privacy Policy" />)} />
          <Route path="terms" element={lazyEl(<LegalPage slug="terms" fallbackTitle="Terms & Conditions" />)} />
          <Route path="cookies" element={lazyEl(<LegalPage slug="cookies" fallbackTitle="Cookie Policy" />)} />
          <Route path="disclaimer" element={lazyEl(<LegalPage slug="disclaimer" fallbackTitle="Disclaimer" />)} />
          <Route path="accessibility" element={lazyEl(<LegalPage slug="accessibility" fallbackTitle="Accessibility Statement" />)} />
          <Route path="projects" element={lazyEl(<CollectionPage collection="project" />)} />
          <Route path="client-work" element={lazyEl(<CollectionPage collection="client" />)} />
          <Route path="case-studies" element={lazyEl(<CollectionPage collection="case-study" />)} />
          <Route path="experiments" element={lazyEl(<CollectionPage collection="experiment" />)} />
          <Route path="projects/:slug" element={lazyEl(<ProjectDetailPage />)} />
          <Route path="journal" element={lazyEl(<JournalPage />)} />
          <Route path="journal/:slug" element={lazyEl(<ArticleDetailPage />)} />
          <Route path="login" element={lazyEl(<LoginPage />)} />
          <Route path="signup" element={lazyEl(<SignupPage />)} />
          <Route path="forgot-password" element={lazyEl(<ForgotPasswordPage />)} />
          <Route path="guardian-consent" element={lazyEl(<GuardianConsentPage />)} />
          <Route
            path="dashboard"
            element={
              <RequireAuth>
                <Suspense fallback={<RouteFallback />}>
                  <DashboardLayout />
                </Suspense>
              </RequireAuth>
            }
          >
            <Route index element={lazyEl(<DashboardOverview />)} />
            <Route path="profile" element={lazyEl(<DashboardProfile />)} />
            <Route path="security" element={lazyEl(<DashboardSecurity />)} />
            <Route path="privacy" element={lazyEl(<DashboardPrivacy />)} />
            <Route path="tickets" element={lazyEl(<UserTicketsPage />)} />
            <Route path="tickets/new" element={lazyEl(<NewTicketPage />)} />
            <Route path="tickets/:ticketId" element={lazyEl(<TicketDetailPage staffView={false} />)} />
            <Route path="privacy-centre" element={lazyEl(<PrivacyCentrePage />)} />
          </Route>
          <Route
            path="client"
            element={
              <RequireAuth>
                <Suspense fallback={<RouteFallback />}>
                  <ClientPortalPage />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route
            path="admin"
            element={
              <RequireAuth admin>
                <Suspense fallback={<RouteFallback />}>
                  <AdminLayout />
                </Suspense>
              </RequireAuth>
            }
          >
            <Route index element={lazyEl(<AdminOverview />)} />
            <Route path="users" element={lazyEl(<AdminUsersPage />)} />
            <Route path="projects" element={lazyEl(<AdminResourcePage resource="projects" />)} />
            <Route path="client-work" element={lazyEl(<AdminResourcePage resource="clientWork" />)} />
            <Route path="services" element={lazyEl(<AdminResourcePage resource="services" />)} />
            <Route path="content" element={lazyEl(<AdminContentPage />)} />
            <Route path="articles" element={lazyEl(<AdminResourcePage resource="articles" />)} />
            <Route path="faq" element={lazyEl(<AdminResourcePage resource="faqs" />)} />
            <Route path="support" element={lazyEl(<AdminTicketsPage />)} />
            <Route path="support/:ticketId" element={lazyEl(<TicketDetailPage staffView />)} />
            <Route path="consents" element={lazyEl(<AdminConsentsPage />)} />
            <Route path="privacy-requests" element={lazyEl(<AdminPrivacyRequestsPage />)} />
            <Route path="security" element={lazyEl(<AdminSecurityPage />)} />
            <Route path="audit-logs" element={lazyEl(<AdminAuditPage />)} />
            <Route path="announcements" element={lazyEl(<AdminResourcePage resource="announcements" />)} />
            <Route path="settings" element={lazyEl(<AdminSettingsPage />)} />
          </Route>
          <Route path="*" element={lazyEl(<NotFoundPage />)} />
        </Route>
      </Routes>
      <CookieConsent />
    </>
  );
}
