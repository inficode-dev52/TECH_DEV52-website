import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getSiteSettings } from "../services/database";
import type { SiteSettingsPublic } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Card, Reveal } from "../components/ui";
import { FOUNDER_NAME } from "../lib/config";

export default function AboutPage() {
  useSeo({
    title: "About",
    description:
      "About TECH_DEV52 — an independent digital technology studio focused on software, websites, web applications and digital solutions.",
    path: "/about"
  });

  const [settings, setSettings] = useState<SiteSettingsPublic>({});
  useEffect(() => {
    getSiteSettings().then(setSettings).catch(() => undefined);
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="About"
        title="A studio built on craft and candour"
        lede={settings.aboutIntro ?? "TECH_DEV52 is an independent digital technology studio focused on software, websites, web applications and digital solutions."}
        breadcrumbs={[{ label: "About" }]}
      />
      <section className="section">
        <div className="container-narrow prose">
          <p>
            TECH_DEV52 is run by {FOUNDER_NAME}. The studio exists to do a small number of things properly: understand a
            problem, design a solution that fits it, build it with production discipline, and deploy it with
            documentation and support.
          </p>
          <p>
            The studio does not publish invented metrics, fabricated client counts or purchased credibility. What you
            see on this site is what exists: the projects in the portfolio, the services offered, and a direct working
            relationship with the person who builds your software.
          </p>
          <h2>How engagements work</h2>
          <ul>
            <li>Every enquiry gets an honest assessment of scope and feasibility.</li>
            <li>Work is planned in small, reviewable increments with clear status updates.</li>
            <li>Client projects live in a private portal with milestones, updates and deliverables.</li>
            <li>Support continues after launch through the ticket system.</li>
          </ul>
          <h2>Principles</h2>
          <ul>
            <li><strong>Learn.</strong> Research before code. Understand the domain first.</li>
            <li><strong>Build.</strong> Small increments, tested and reviewed as they are made.</li>
            <li><strong>Deploy.</strong> Ship it, monitor it, document it, support it.</li>
          </ul>
          <div className="legal-note">
            This page describes how the studio works. Statements here describe intent and process, not legal guarantees.
            See the <Link to="/terms">Terms &amp; Conditions</Link> for engagement terms.
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="container grid grid-3">
          <Reveal><Card><h3>Independent</h3><p className="muted small mb-0">One studio, one point of contact, full accountability for the work.</p></Card></Reveal>
          <Reveal delay={80}><Card><h3>Production-minded</h3><p className="muted small mb-0">Real authentication, real databases, real security rules — not screen mockups.</p></Card></Reveal>
          <Reveal delay={160}><Card><h3>Honest</h3><p className="muted small mb-0">No fake numbers, no invented clients, no over-promised timelines.</p></Card></Reveal>
        </div>
      </section>
    </>
  );
}
