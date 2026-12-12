import { NavLink, Outlet } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui";

export default function AdminLayout() {
  useSeo({
    title: "Admin",
    description: "TECH_DEV52 administration.",
    path: "/admin",
    noIndex: true
  });

  const { role, isAdmin, canManageTickets, canManageContent } = useAuth();

  return (
    <div className="container shell">
      <nav className="shell-nav" aria-label="Admin">
        <span className="shell-nav-heading">Admin · {role}</span>
        <NavLink to="/admin" end>Overview</NavLink>
        {isAdmin ? <NavLink to="/admin/users">Users</NavLink> : null}
        {canManageContent ? (
          <>
            <NavLink to="/admin/projects">Projects</NavLink>
            <NavLink to="/admin/client-work">Client work</NavLink>
            <NavLink to="/admin/services">Services</NavLink>
            <NavLink to="/admin/content">Site content</NavLink>
            <NavLink to="/admin/articles">Articles</NavLink>
            <NavLink to="/admin/faq">FAQ</NavLink>
            <NavLink to="/admin/announcements">Announcements</NavLink>
          </>
        ) : null}
        {canManageTickets ? <NavLink to="/admin/support">Support tickets</NavLink> : null}
        {isAdmin ? (
          <>
            <NavLink to="/admin/consents">Consents</NavLink>
            <NavLink to="/admin/privacy-requests">Privacy requests</NavLink>
            <NavLink to="/admin/security">Security</NavLink>
            <NavLink to="/admin/audit-logs">Audit logs</NavLink>
            <NavLink to="/admin/settings">Settings</NavLink>
          </>
        ) : null}
      </nav>
      <div>
        <div className="row-between mb-2">
          <h1 className="mb-0" style={{ fontSize: "1.6rem" }}>Admin</h1>
          <Badge tone={isAdmin ? "success" : "info"}>{isAdmin ? "Owner/Administrator" : role}</Badge>
        </div>
        <p className="small muted">
          Permissions are enforced by signed custom claims verified in database rules and backend functions — not by
          this menu.
        </p>
        <Outlet />
      </div>
    </div>
  );
}
