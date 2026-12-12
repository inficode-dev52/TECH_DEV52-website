import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  addInternalNote,
  assignTicket,
  getInternalNotes,
  getTicket,
  getTicketMessages,
  replyToTicket,
  setTicketPriority,
  setTicketStatus
} from "../../services/tickets";
import { uploadTicketAttachment } from "../../services/storage";
import type { TicketMessageRecord, TicketPriority, TicketRecord, TicketStatus } from "../../types";
import { Alert, Badge, Button, Card, Select, SkeletonCard, TextArea } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { TICKET_PRIORITIES, TICKET_STATUS_LABELS, TICKET_STATUS_TONES } from "./constants";

export default function TicketDetailPage({ staffView }: { staffView?: boolean }) {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const { user, canManageTickets } = useAuth();
  const [ticket, setTicket] = useState<(TicketRecord & { id: string }) | null>(null);
  const [messages, setMessages] = useState<(TicketMessageRecord & { id: string })[]>([]);
  const [notes, setNotes] = useState<(TicketMessageRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [reply, setReply] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const isStaff = staffView && canManageTickets;

  useEffect(() => {
    let active = true;
    if (!ticketId || !user) return;
    setLoading(true);
    setNotFound(false);
    getTicket(ticketId)
      .then((t) => {
        if (!active) return;
        if (!t) {
          setNotFound(true);
          return;
        }
        if (!isStaff && t.uid !== user.uid) {
          setNotFound(true);
          return;
        }
        setTicket(t);
        return Promise.all([
          getTicketMessages(ticketId, user.uid, Boolean(isStaff)),
          isStaff ? getInternalNotes(ticketId) : Promise.resolve([])
        ]).then(([m, n]) => {
          if (!active) return;
          setMessages(m);
          setNotes(n);
        });
      })
      .catch(() => active && setNotFound(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [ticketId, user, isStaff]);

  if (loading) return <SkeletonCard />;
  if (notFound || !ticket) {
    return (
      <Alert tone="danger">
        Ticket not found, or you do not have access to it. Tickets are only visible to their owner and authorized
        staff. <Link to="/dashboard/tickets">Back to my tickets</Link>
      </Alert>
    );
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !ticketId) return;
    setError(null);
    setSent(false);
    let attachmentName: string | undefined;
    if (attachment) {
      const upload = await uploadTicketAttachment(user, ticketId, attachment);
      if (!upload.ok) {
        setError(upload.message ?? "Attachment upload failed.");
        return;
      }
      attachmentName = attachment.name;
    }
    const result = await replyToTicket(ticketId, user.uid, reply, isStaff ? "admin" : "user", attachmentName);
    if (!result.ok) {
      setError(result.message ?? "Reply could not be sent.");
      return;
    }
    setReply("");
    setAttachment(null);
    setSent(true);
    setMessages(await getTicketMessages(ticketId, user.uid, Boolean(isStaff)));
    setTicket(await getTicket(ticketId));
  }

  async function sendNote(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !ticketId || !isStaff) return;
    const result = await addInternalNote(ticketId, user.uid, note);
    if (result.ok) {
      setNote("");
      setNotes(await getInternalNotes(ticketId));
    } else {
      setError(result.message ?? "Note could not be saved.");
    }
  }

  async function changeStatus(status: TicketStatus) {
    if (!ticketId) return;
    await setTicketStatus(ticketId, status);
    setTicket(await getTicket(ticketId));
  }

  async function changePriority(priority: TicketPriority) {
    if (!ticketId) return;
    await setTicketPriority(ticketId, priority);
    setTicket(await getTicket(ticketId));
  }

  async function changeAssignment(uid: string) {
    if (!ticketId) return;
    await assignTicket(ticketId, uid === "" ? null : uid);
    setTicket(await getTicket(ticketId));
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>{ticket.subject}</h2>
          <p className="small muted mb-0">
            Ticket <span className="mono">{ticket.ticketId}</span> · {ticket.category} · created{" "}
            {formatTimestamp(ticket.createdAt)}
          </p>
        </div>
        <Badge tone={TICKET_STATUS_TONES[ticket.status] ?? "neutral"}>
          {TICKET_STATUS_LABELS[ticket.status] ?? ticket.status}
        </Badge>
      </div>

      {isStaff ? (
        <Card>
          <div className="grid grid-3">
            <label className="field mb-0">
              <span className="field-label">Status</span>
              <Select value={ticket.status} onChange={(e) => void changeStatus(e.target.value as TicketStatus)}>
                {Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </label>
            <label className="field mb-0">
              <span className="field-label">Priority</span>
              <Select value={ticket.priority} onChange={(e) => void changePriority(e.target.value as TicketPriority)}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </Select>
            </label>
            <label className="field mb-0">
              <span className="field-label">Assigned admin</span>
              <Select value={ticket.assignedAdmin ?? ""} onChange={(e) => void changeAssignment(e.target.value)}>
                <option value="">Unassigned</option>
                <option value={user?.uid ?? ""}>Me ({user?.email})</option>
              </Select>
            </label>
          </div>
        </Card>
      ) : null}

      <div className="stack">
        {messages.map((m) => (
          <Card
            key={m.id}
            style={
              m.role === "user"
                ? { borderLeft: "3px solid var(--accent)" }
                : { borderLeft: "3px solid var(--success)" }
            }
          >
            <div className="row-between mb-2">
              <strong className="small">{m.role === "user" ? "User" : "Support"}</strong>
              <span className="small muted">{formatTimestamp(m.at)}</span>
            </div>
            <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
            {m.attachmentName ? (
              <p className="small muted mt-1 mb-0">Attachment: {m.attachmentName}</p>
            ) : null}
          </Card>
        ))}
      </div>

      {isStaff && notes.length > 0 ? (
        <div className="stack">
          <h3 className="mb-0">Internal notes (staff only)</h3>
          {notes.map((n) => (
            <Card
              key={n.id}
              style={{ borderLeft: "3px solid var(--warning)", background: "var(--warning-soft)" }}
            >
              <div className="row-between mb-2">
                <strong className="small">Internal note</strong>
                <span className="small muted">{formatTimestamp(n.at)}</span>
              </div>
              <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{n.body}</p>
            </Card>
          ))}
        </div>
      ) : null}

      <Card>
        <h3>Reply</h3>
        {sent ? <Alert tone="success">Reply sent.</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <form onSubmit={sendReply}>
          <TextArea value={reply} onChange={(e) => setReply(e.target.value)} required maxLength={5000} />
          <div className="row mt-1">
            <Button type="submit" className="btn-sm">{isStaff ? "Send reply (sets status to Waiting for User)" : "Send reply"}</Button>
          </div>
        </form>
        {isStaff ? (
          <form onSubmit={sendNote} className="mt-3">
            <h3>Internal note</h3>
            <p className="muted small">Internal notes are never shown to the user — access is blocked by database rules, not just hidden in the UI.</p>
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} required maxLength={5000} />
            <div className="row mt-1">
              <Button type="submit" variant="secondary" className="btn-sm">Save internal note</Button>
            </div>
          </form>
        ) : null}
      </Card>

      {!staffView ? (
        <div className="row">
          <Link to="/dashboard/tickets" className="btn btn-ghost btn-sm">← All tickets</Link>
          <Button variant="ghost" className="btn-sm" onClick={() => navigate("/dashboard/tickets")}>Back</Button>
        </div>
      ) : (
        <Link to="/admin/support" className="btn btn-ghost btn-sm">← Back to queue</Link>
      )}
    </div>
  );
}
