import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { getPublishedAnnouncements } from "../services/database";
import { logout } from "../services/auth";
import { openCookiePreferences } from "../features/privacy/cookieBus";
import type { AnnouncementRecord } from "../types";
import { MenuIcon, CloseIcon } from "./Icons";
import { Button } from "./ui";

const primaryNav = [
  { to: "/about", label: "About" },
  { to: "/projects", label: "Projects" },
  { to: "/services", label: "Services" },
  { to: "/journal", label: "Journal" },
  { to: "/contact", label: "Contact" }
];

const footerNav: { heading: string; links: { to: string; label: string }[] }[] = [
  {
    heading: "Studio",
    links: [
      { to: "/about", label: "About" },
      { to: "/founder", label: "Founder" },
      { to: "/projects", label: "Projects" },
      { to: "/client-work", label: "Client work" },
      { to: "/services", label: "Services" },
      { to: "/case-studies", label: "Case studies" },
      { to: "/experiments", label: "Experiments" }
    ]
  },
  {
    heading: "Resources",
    links: [
      { to: "/journal", label: "Journal" },
      { to: "/faq", label: "FAQ" },
      { to: "/help", label: "Help centre" },
      { to: "/status", label: "Announcements & status" },
      { to: "/support", label: "Contact admin" }
    ]
  },
  {
    heading: "Legal & trust",
    links: [
      { to: "/privacy", label: "Privacy Policy" },
      { to: "/terms", label: "Terms & Conditions" },
      { to: "/cookies", label: "Cookie Policy" },
      { to: "/disclaimer", label: "Disclaimer" },
      { to: "/accessibility", label: "Accessibility" },
      { to: "/security", label: "Security" },
      { to: "/privacy-centre", label: "Privacy centre" }
    ]
  }
];

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="breadcrumbs container" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((item, i) => (
        <span key={i} className="row" style={{ gap: "0.4rem" }}>
          <span className="sep" aria-hidden="true">/</span>
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span className="current">{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

function AnnouncementBar() {
  const [announcement, setAnnouncement] = useState<AnnouncementRecord | null>(null);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    getPublishedAnnouncements()
      .then((all) => {
        if (!active) return;
        const latest = all.find((a) => a.kind === "incident") ?? all.find((a) => a.kind === "maintenance") ?? all[0];
        setAnnouncement(latest ?? null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (!announcement) return null;
  return (
    <div className={`announce-bar ${announcement.kind}`}>
      <div className="container">
        <strong>{announcement.title}</strong> — {announcement.body}
      </div>
    </div>
  );
}

export default function SiteLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAdmin } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <AnnouncementBar />
      <header className="site-header">
        <div className="container site-header-inner">
          <Link to="/" className="brand">
            TECH_DEV52 <span className="brand-tag">Learn. Build. Deploy.</span>
          </Link>
          <nav className="nav-desktop" aria-label="Primary">
            {primaryNav.map((item) => (
              <NavLink key={item.to} to={item.to}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                {isAdmin ? (
                  <Link to="/admin" className="btn btn-ghost btn-sm">
                    Admin
                  </Link>
                ) : null}
                <Link to="/dashboard" className="btn btn-secondary btn-sm">
                  Dashboard
                </Link>
                <Button variant="ghost" className="btn-sm" onClick={() => void logout()}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link to="/contact" className="btn btn-primary btn-sm">
                  Start a project
                </Link>
              </>
            )}
            <button
              className="icon-btn nav-toggle"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav id="mobile-nav" className="mobile-nav container" aria-label="Mobile">
            {[
              ...primaryNav,
              { to: "/faq", label: "FAQ" },
              { to: "/support", label: "Support" },
              ...(user ? [{ to: "/dashboard", label: "My dashboard" }] : [{ to: "/login", label: "Sign in" }])
            ].map((item) => (
              <NavLink key={item.to} to={item.to}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        ) : null}
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <p className="brand" style={{ color: "var(--white)" }}>
                TECH_DEV52
              </p>
              <p className="small" style={{ maxWidth: "34ch" }}>
                An independent digital technology studio focused on software, websites, web applications and digital
                solutions. Founded by Kunal Jadhav.
              </p>
            </div>
            {footerNav.map((group) => (
              <div key={group.heading}>
                <h4>{group.heading}</h4>
                <div className="footer-links">
                  {group.links.map((link) => (
                    <Link key={link.to} to={link.to}>
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} TECH_DEV52 · Kunal Jadhav. All rights reserved.</span>
            <span className="row" style={{ gap: "1rem" }}>
              <button onClick={() => openCookiePreferences()}>Cookie settings</button>
              <Link to="/accessibility">Accessibility</Link>
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
