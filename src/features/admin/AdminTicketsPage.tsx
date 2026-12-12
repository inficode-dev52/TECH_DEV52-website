import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getAllTickets } from "../../services/tickets";
import type { TicketRecord } from "../../types";
import { Badge, EmptyState, Select, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { TICKET_STATUS_LABELS, TICKET_STATUS_TONES } from "../support/constants";

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<(TicketRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    let active = true;
    getAllTickets()
      .then((t) => active && setTickets(t))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchesSearch = !q || t.subject.toLowerCase().includes(q) || t.email.toLowerCase().includes(q) || t.ticketId.includes(q);
      const matchesStatus = status === "all" || t.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [tickets, search, status]);

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <div className="row-between">
        <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Support queue</h2>
        <div className="row">
          <div className="search-bar">
            <input type="search" placeholder="Search subject, email, ticket ID…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search tickets" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" style={{ maxWidth: 180 }}>
            <option value="all">All statuses</option>
            {Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </div>
      </div>
      {filtered.length === 0 ? (
        <EmptyState title="No tickets found" body="No tickets match the current filters. New tickets appear here as users submit them." />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>User</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong>{t.subject}</strong>
                    <div className="mono small muted">{t.ticketId}</div>
                  </td>
                  <td className="small">{t.email}</td>
                  <td>{t.priority}</td>
                  <td><Badge tone={TICKET_STATUS_TONES[t.status] ?? "neutral"}>{TICKET_STATUS_LABELS[t.status] ?? t.status}</Badge></td>
                  <td className="small">{formatTimestamp(t.updatedAt)}</td>
                  <td className="right">
                    <Link to={`/admin/support/${t.id}`} className="btn btn-secondary btn-sm">Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
