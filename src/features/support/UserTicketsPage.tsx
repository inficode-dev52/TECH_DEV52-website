import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { getUserTickets } from "../../services/tickets";
import type { TicketRecord } from "../../types";
import { Badge, EmptyState, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { TICKET_STATUS_LABELS, TICKET_STATUS_TONES } from "./constants";

export default function UserTicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<(TicketRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getUserTickets(user.uid)
      .then(setTickets)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <div className="row-between">
        <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>My tickets</h2>
        <Link to="/dashboard/tickets/new" className="btn btn-primary btn-sm">New ticket</Link>
      </div>
      {tickets.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          body="Support tickets you open — technical problems, account issues, bugs or project enquiries — will be listed here with their full conversation."
          action={<Link to="/dashboard/tickets/new" className="btn btn-secondary">Open your first ticket</Link>}
        />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Category</th>
                <th>Status</th>
                <th>Created</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td><Link to={`/dashboard/tickets/${t.id}`}>{t.subject}</Link></td>
                  <td className="small muted">{t.category}</td>
                  <td><Badge tone={TICKET_STATUS_TONES[t.status] ?? "neutral"}>{TICKET_STATUS_LABELS[t.status] ?? t.status}</Badge></td>
                  <td className="small">{formatTimestamp(t.createdAt)}</td>
                  <td className="small">{formatTimestamp(t.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
