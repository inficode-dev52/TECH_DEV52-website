import { useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { useAuth } from "../hooks/useAuth";
import { createTicket } from "../services/tickets";
import { SUPPORT_EMAIL } from "../lib/config";
import { PageHeader } from "../components/PageHeader";
import { Alert, Button, Card, Field, Select, TextArea, TextInput } from "../components/ui";
import { TICKET_CATEGORIES } from "../features/support/constants";
import { isValidEmail } from "../lib/validation";

export default function ContactPage() {
  useSeo({
    title: "Contact",
    description:
      "Contact TECH_DEV52 about a project, an enquiry or a question. Direct, honest answers about scope and fit.",
    path: "/contact"
  });

  const { user } = useAuth();
  const [category, setCategory] = useState("project-enquiry");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "danger"; message: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    if (!user) {
      if (!isValidEmail(email)) {
        setResult({ tone: "danger", message: "Please enter a valid email address, or sign in first." });
        return;
      }
      window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(description)}`;
      setResult({ tone: "success", message: "Your email client has been opened. You can also create an account to track enquiries as tickets." });
      return;
    }
    setBusy(true);
    const outcome = await createTicket({
      category: category as never,
      subject,
      description,
      priority: "medium",
      uid: user.uid,
      email: user.email ?? email
    });
    setBusy(false);
    if (outcome.ok) {
      setSubject("");
      setDescription("");
      setResult({ tone: "success", message: "Enquiry received. Track it in your dashboard under Support tickets." });
    } else {
      setResult({ tone: "danger", message: outcome.message ?? "The enquiry could not be sent. Please try again." });
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Start a conversation"
        lede="Tell us what you want to build. You will get a direct answer about scope, timeline and fit — no sales script."
        breadcrumbs={[{ label: "Contact" }]}
      />
      <section className="section">
        <div className="container grid grid-2">
          <div className="prose">
            <h2>Project enquiries</h2>
            <p className="muted">
              Use the form to describe your project. Signed-in users get a tracked ticket with replies in their
              dashboard; others are handed to email.
            </p>
            <h2>Other ways to reach the studio</h2>
            <ul className="muted small">
              <li>General support: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></li>
              <li>Account or login problems: <Link to="/help">Help centre</Link></li>
              <li>Privacy and data requests: <Link to="/privacy-centre">Privacy centre</Link></li>
            </ul>
            <Card>
              <h3 className="mt-0">Before you write</h3>
              <p className="muted small mb-0">
                Never send passwords, one-time codes or tokens by email or ticket — support will never ask for them.
              </p>
            </Card>
          </div>
          <Card>
            <form onSubmit={submit} noValidate>
              {result ? <Alert tone={result.tone}>{result.message}</Alert> : null}
              <Field label="Topic" required>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Select>
              </Field>
              {!user ? (
                <Field label="Your email" required>
                  <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                </Field>
              ) : null}
              <Field label="Subject" required>
                <TextInput value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={140} required />
              </Field>
              <Field label="What do you need?" required hint="Scope, goal, and any timeline. Minimum 20 characters.">
                <TextArea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} required />
              </Field>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Sending…" : "Send enquiry"}
              </Button>
              {!user ? (
                <p className="small muted mt-1 mb-0">
                  <Link to="/login">Sign in</Link> or <Link to="/signup">create an account</Link> to track this
                  conversation as a support ticket.
                </p>
              ) : null}
            </form>
          </Card>
        </div>
      </section>
    </>
  );
}
