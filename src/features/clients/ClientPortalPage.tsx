import { useEffect, useState } from "react";
import { useSeo } from "../../hooks/useSeo";
import { useAuth } from "../../hooks/useAuth";
import { addClientFeedback, getClientAssignments } from "../../services/database";
import type { ClientAssignmentRecord } from "../../types";
import { Alert, Button, Card, EmptyState, SkeletonCard, TextArea } from "../../components/ui";
import { formatDate, formatTimestamp } from "../../lib/format";

export default function ClientPortalPage() {
  useSeo({
    title: "Client portal",
    description: "Assigned projects, milestones, updates and deliverables for TECH_DEV52 clients.",
    path: "/client",
    noIndex: true
  });

  const { user } = useAuth();
  const [assignments, setAssignments] = useState<(ClientAssignmentRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    setLoading(true);
    getClientAssignments(user.uid)
      .then(setAssignments)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function sendFeedback(assignmentId: string) {
    if (!user) return;
    const body = (feedbackDraft[assignmentId] ?? "").trim();
    if (body.length < 3) {
      setNotice("Feedback cannot be empty.");
      return;
    }
    await addClientFeedback(assignmentId, user.uid, body);
    setFeedbackDraft((d) => ({ ...d, [assignmentId]: "" }));
    setNotice("Feedback sent to the studio.");
    load();
  }

  if (loading) {
    return (
      <div className="container section-tight">
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="container section-tight">
      <h1>Client portal</h1>
      <p className="lede">
        Projects explicitly assigned to your account. You can only see work assigned to you — access is enforced by
        database rules keyed to your user ID, not by the interface.
      </p>
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      {assignments.length === 0 ? (
        <EmptyState
          title="No assigned projects"
          body="When the studio starts a project for you, it will appear here with status, milestones, updates and deliverables."
          action={
            <Button variant="secondary" onClick={() => (window.location.href = "/dashboard/tickets/new")}>
              Ask about a project
            </Button>
          }
        />
      ) : (
        <div className="stack mt-3">
          {assignments.map((a) => (
            <Card key={a.id}>
              <div className="row-between">
                <h2 style={{ fontSize: "1.3rem", margin: 0 }}>{a.title}</h2>
                <span className="badge badge-info">{a.status}</span>
              </div>
              {a.overview ? <p className="muted mt-1">{a.overview}</p> : null}
              <p className="small muted">Started {formatDate(a.createdAt)}</p>

              <div className="grid grid-2 mt-2">
                <div>
                  <h3>Milestones</h3>
                  {(a.milestones ?? []).length === 0 ? (
                    <p className="muted small">No milestones yet.</p>
                  ) : (
                    <ul className="small">
                      {(a.milestones ?? []).map((m) => (
                        <li key={m.id}>
                          {m.title} — <span className="muted">{m.status}{m.dueDate ? `, due ${m.dueDate}` : ""}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <h3>Deliverables</h3>
                  {(a.deliverables ?? []).length === 0 ? (
                    <p className="muted small">No deliverables published yet.</p>
                  ) : (
                    <ul className="small">
                      {(a.deliverables ?? []).map((d) => (
                        <li key={d.id}>
                          <a href={d.url} target="_blank" rel="noopener noreferrer nofollow">{d.label}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3>Updates</h3>
                  {(a.updates ?? []).length === 0 ? (
                    <p className="muted small">No updates yet.</p>
                  ) : (
                    <ul className="small">
                      {(a.updates ?? []).slice().sort((x, y) => (y.at ?? 0) - (x.at ?? 0)).map((u) => (
                        <li key={u.id}>
                          {u.body} <span className="muted">· {formatTimestamp(u.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <h3>Recent feedback</h3>
                  {(a.feedback ?? []).length === 0 ? (
                    <p className="muted small">No feedback yet.</p>
                  ) : (
                    <ul className="small">
                      {(a.feedback ?? []).slice().sort((x, y) => (y.at ?? 0) - (x.at ?? 0)).slice(0, 5).map((f) => (
                        <li key={f.id}>
                          {f.body} <span className="muted">· {formatTimestamp(f.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-2">
                <h3>Send feedback</h3>
                <TextArea
                  value={feedbackDraft[a.id] ?? ""}
                  onChange={(e) => setFeedbackDraft((d) => ({ ...d, [a.id]: e.target.value }))}
                  maxLength={2000}
                />
                <div className="mt-1">
                  <Button className="btn-sm" onClick={() => void sendFeedback(a.id)}>Send feedback</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
