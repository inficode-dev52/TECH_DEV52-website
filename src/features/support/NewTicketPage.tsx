import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useSeo } from "../../hooks/useSeo";
import { createTicket } from "../../services/tickets";
import { uploadTicketAttachment } from "../../services/storage";
import { SUPPORT_ATTACHMENTS_ENABLED } from "../../lib/config";
import { Alert, Button, Card, Field, Select, TextArea, TextInput } from "../../components/ui";
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from "./constants";
import { validateTicketDescription, validateTicketSubject } from "../../lib/validation";

export default function NewTicketPage() {
  useSeo({
    title: "New support ticket",
    description: "Open a support ticket with TECH_DEV52.",
    path: "/dashboard/tickets/new",
    noIndex: true
  });

  const { user } = useAuth();
  const navigate = useNavigate();
  const [category, setCategory] = useState("general");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) return;
    const subjectError = validateTicketSubject(subject);
    if (subjectError) return setError(subjectError);
    const descriptionError = validateTicketDescription(description);
    if (descriptionError) return setError(descriptionError);

    setBusy(true);
    const result = await createTicket({
      category: category as never,
      subject,
      description,
      priority: priority as never,
      uid: user.uid,
      email: user.email ?? ""
    });
    if (!result.ok) {
      setBusy(false);
      return setError(result.message ?? "The ticket could not be created.");
    }
    if (attachment) {
      const upload = await uploadTicketAttachment(user, result.ticketId as string, attachment);
      if (!upload.ok) {
        setBusy(false);
        return setError(`Ticket created, but the screenshot upload failed: ${upload.message}`);
      }
    }
    setBusy(false);
    navigate(`/dashboard/tickets/${result.ticketId}`);
  }

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>New support ticket</h2>
      <Card>
        {SUPPORT_ATTACHMENTS_ENABLED ? null : (
          <Alert tone="info">
            Screenshot attachments are currently disabled by configuration. Describe the issue in text; attachment
            support can be enabled once Storage rules are deployed.
          </Alert>
        )}
        <form onSubmit={submit} noValidate>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="grid grid-2">
            <Field label="Category" required>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" required>
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Subject" required>
            <TextInput value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={140} required />
          </Field>
          <Field label="Description" required hint="What happened, what you expected, and steps to reproduce if relevant.">
            <TextArea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} required />
          </Field>
          {SUPPORT_ATTACHMENTS_ENABLED ? (
            <Field label="Screenshot (optional)" hint="PNG, JPEG or WebP, up to 5 MB. Never screenshot passwords or codes.">
              <TextInput type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setAttachment(e.target.files?.[0] ?? null)} />
            </Field>
          ) : null}
          <Alert tone="warning">
            Never include passwords, one-time codes, tokens or session cookies in a ticket. Support will never ask for
            them.
          </Alert>
          <div className="row">
            <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create ticket"}</Button>
            <Link to="/dashboard/tickets" className="btn btn-ghost btn-sm">Cancel</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
