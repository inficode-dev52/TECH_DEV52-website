import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { confirmGuardianConsent } from "../../services/auth";
import { PageHeader } from "../../components/PageHeader";
import { Alert, Button, Card } from "../../components/ui";

export default function GuardianConsentPage() {
  useSeo({
    title: "Guardian consent",
    description: "Confirm or refuse guardian consent for a TECH_DEV52 account using the single-use link from the consent email.",
    path: "/guardian-consent",
    noIndex: true
  });

  const [params] = useSearchParams();
  const requestId = params.get("request") ?? "";
  const token = params.get("token") ?? "";
  const [busy, setBusy] = useState<"granted" | "refused" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function decide(decision: "granted" | "refused") {
    setBusy(decision);
    setResult(null);
    const outcome = await confirmGuardianConsent(requestId, token, decision);
    setResult(outcome);
    setBusy(null);
  }

  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Guardian consent"
        lede="Use the single-use link from the consent email to confirm or refuse consent for a TECH_DEV52 account."
        breadcrumbs={[{ label: "Guardian consent" }]}
      />
      <section className="section-tight">
        <div className="container grid grid-2">
          <Card>
            {!requestId || !token ? (
              <>
                <Alert tone="warning">
                  This page needs the request reference and token from the consent email. Open the link sent to the
                  guardian email address, or ask the account holder to send a new consent request.
                </Alert>
                <div className="row">
                  <Link to="/support" className="btn btn-secondary">Contact support</Link>
                </div>
              </>
            ) : result ? (
              <>
                <Alert tone={result.ok ? "success" : "danger"}>{result.message}</Alert>
                <p className="small muted">
                  {result.ok
                    ? "If consent was granted, the account holder can now sign in after verifying their email address. If it was refused, the account stays disabled and its data can be deleted on request."
                    : "No decision was recorded. The link may have expired, been already used, or the token may not match. Links are single-use and valid for 14 days."}
                </p>
                <div className="row">
                  <Link to="/" className="btn btn-secondary">Home</Link>
                </div>
              </>
            ) : (
              <>
                <p className="small">
                  You are confirming consent for a TECH_DEV52 account registered with your contact details. Consent is
                  recorded once, server-side, against this single-use link. No identity documents are collected through
                  the website.
                </p>
                <p className="small muted">
                  If you refuse, or do nothing, the account stays disabled. You can also ask for the account and its
                  data to be deleted through the privacy contact channel.
                </p>
                <div className="row">
                  <Button className="btn btn-primary" disabled={busy !== null} onClick={() => void decide("granted")}>
                    {busy === "granted" ? "Recording…" : "I consent"}
                  </Button>
                  <Button variant="secondary" className="btn btn-secondary" disabled={busy !== null} onClick={() => void decide("refused")}>
                    {busy === "refused" ? "Recording…" : "I do not consent"}
                  </Button>
                </div>
              </>
            )}
          </Card>
          <div className="prose">
            <h2>How this works</h2>
            <p className="muted small">
              When someone under 18 registers, the account is created in a disabled state ("pending guardian consent")
              and cannot sign in or read or write protected data. A consent request email is sent to the guardian with
              a single-use, 14-day link to this page.
            </p>
            <p className="muted small">
              Only a confirmed consent through this verified flow — not a checkbox in the registration form — activates
              the account. The confirmation is processed by the trusted backend and recorded in the consent history and
              the audit log.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
