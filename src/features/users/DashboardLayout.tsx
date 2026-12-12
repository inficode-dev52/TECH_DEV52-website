import { NavLink, Outlet } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui";

export default function DashboardLayout() {
  useSeo({
    title: "Dashboard",
    description: "Your TECH_DEV52 account dashboard.",
    path: "/dashboard",
    noIndex: true
  });

  const { user } = useAuth();

  return (
    <div className="container shell">
      <nav className="shell-nav" aria-label="Dashboard">
        <span className="shell-nav-heading">Account</span>
        <NavLink to="/dashboard" end>Overview</NavLink>
        <NavLink to="/dashboard/profile">Profile</NavLink>
        <NavLink to="/dashboard/security">Security</NavLink>
        <NavLink to="/dashboard/privacy">Privacy & consents</NavLink>
        <span className="shell-nav-heading">Support</span>
        <NavLink to="/dashboard/tickets">My tickets</NavLink>
        <NavLink to="/dashboard/tickets/new">New ticket</NavLink>
        <NavLink to="/dashboard/privacy-centre">Privacy centre</NavLink>
        {user?.emailVerified ? (
          <span className="shell-nav-heading">More</span>
        ) : null}
      </nav>
      <div>
        <div className="row-between mb-2">
          <h1 className="mb-0" style={{ fontSize: "1.6rem" }}>Dashboard</h1>
          {!user?.emailVerified ? <Badge tone="warning">Email not verified</Badge> : <Badge tone="success">Verified</Badge>}
        </div>
        <Outlet />
      </div>
    </div>
  );
}
