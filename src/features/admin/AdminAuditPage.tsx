import { useEffect, useState } from "react";
import { getAuditLogs } from "../../services/admin";
import { Alert, EmptyState, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import type { AuditLogRecord } from "../../types";

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<(AuditLogRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    getAuditLogs()
      .then(setLogs)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonCard />;
  if (error) return <Alert tone="danger">Could not load audit logs. Owner/administrator access is required.</Alert>;

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Audit logs</h2>
      <p className="small muted mb-0">
        Admin actions recorded as create-only entries. Database rules forbid editing or deleting existing log entries.
      </p>
      {logs.length === 0 ? (
        <EmptyState title="No audit entries yet" body="Admin actions (content changes, role changes, suspensions) are recorded here." />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="small nowrap">{formatTimestamp(log.at)}</td>
                  <td className="small">{log.actorEmail || log.actorUid}</td>
                  <td className="mono small">{log.action}</td>
                  <td className="mono small">{log.target ?? "—"}</td>
                  <td className="small muted">{log.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
