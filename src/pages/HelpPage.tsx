import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui";
import { SUPPORT_EMAIL } from "../lib/config";

const helpTopics = [
  {
    title: "Account help",
    body: "Create an account from the signup page. Registration requires your name, email, a strong password, acceptance of the Terms and Privacy Policy, and an age-eligibility confirmation.",
    links: [
      { to: "/signup", label: "Create an account" },
      { to: "/forgot-password", label: "Reset your password" }
    ]
  },
  {
    title: "Login help",
    body: "Five consecutive failed sign-in attempts from the same network lock the account for three hours. The countdown is shown on the login screen and survives refreshes. You can also use password reset at any time.",
    links: [
      { to: "/login", label: "Sign in" },
      { to: "/support", label: "Contact admin about a lockout" }
    ]
  },
  {
    title: "Privacy help",
    body: "Manage marketing consent, cookie preferences and data requests from the Privacy Centre in your dashboard. Consent history is recorded with policy versions and timestamps.",
    links: [
      { to: "/privacy-centre", label: "Privacy centre" },
      { to: "/privacy", label: "Privacy Policy" }
    ]
  },
  {
    title: "Report a bug",
    body: "Open a support ticket with the category 'Website bug'. Describe what you did, what you expected and what happened. Never include passwords or codes in the ticket.",
    links: [
      { to: "/dashboard/tickets/new", label: "Open a ticket" }
    ]
  },
  {
    title: "Security issues",
    body: "Report suspected vulnerabilities or suspicious account activity responsibly. Include reproduction steps where possible. See the security page for disclosure expectations.",
    links: [
      { to: "/security", label: "Security information" }
    ]
  },
  {
    title: "Contact",
    body: `Anything else, write to ${SUPPORT_EMAIL} or open a ticket after signing in.`,
    links: [
      { to: "/contact", label: "Contact page" },
      { to: "/faq", label: "FAQ" }
    ]
  }
];

export default function HelpPage() {
  useSeo({
    title: "Help Centre",
    description: "Help centre for TECH_DEV52 — account help, login help, privacy help, bug reporting and contact information.",
    path: "/help"
  });

  return (
    <>
      <PageHeader
        eyebrow="Help centre"
        title="How can we help?"
        lede="Practical instructions for accounts, sign-in problems, privacy controls and reporting issues."
        breadcrumbs={[{ label: "Help centre" }]}
      />
      <section className="section">
        <div className="container grid grid-3">
          {helpTopics.map((topic) => (
            <Card key={topic.title} className="card-hover" >
              <h3>{topic.title}</h3>
              <p className="muted small">{topic.body}</p>
              <div className="row">
                {topic.links.map((link, idx) => (
                  <Link key={idx} to={link.to} className="small bold">
                    {link.label} →
                  </Link>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}
