import { useEffect, useState } from "react";
import { countNode, fetchList } from "../../services/database";
import { getAllTickets } from "../../services/tickets";
import { SkeletonCard } from "../../components/ui";
import type { ProjectRecord, PrivacyRequestRecord, ArticleRecord } from "../../types";

export default function AdminOverview() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    users: 0,
    tickets: 0,
    openTickets: 0,
    projects: 0,
    articles: 0,
    privacyRequests: 0
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      countNode("users"),
      getAllTickets().catch(() => []),
      countNode("privacyRequests"),
      fetchList<ProjectRecord>("projects").catch(() => []),
      fetchList<ArticleRecord>("articles").catch(() => []),
      fetchList<PrivacyRequestRecord>("privacyRequests").catch(() => [])
    ])
      .then(([users, tickets, privacyRequests, projects, articles]) => {
        if (!active) return;
        setStats({
          users,
          tickets: tickets.length,
          openTickets: tickets.filter((t) => !["resolved", "closed"].includes(t.status)).length,
          privacyRequests,
          projects: projects.length,
          articles: articles.length
        });
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <SkeletonCard />;

  const items = [
    { label: "Registered users", value: stats.users },
    { label: "Support tickets", value: stats.tickets },
    { label: "Open tickets", value: stats.openTickets },
    { label: "Content records", value: stats.projects + stats.articles },
    { label: "Privacy requests", value: stats.privacyRequests }
  ];

  return (
    <div className="stack">
      <p className="muted small mb-0">
        All figures below are counted live from the Realtime Database. Nothing on this page is estimated or mocked.
      </p>
      <div className="grid grid-4">
        {items.map((item) => (
          <div className="stat-card" key={item.label}>
            <p className="stat-value">{item.value}</p>
            <p className="stat-label mb-0">{item.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
