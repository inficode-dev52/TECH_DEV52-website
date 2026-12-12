import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getSiteSettings } from "../services/database";
import type { SiteSettingsPublic } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui";
import { FOUNDER_NAME } from "../lib/config";

export default function FounderPage() {
  useSeo({
    title: "Founder",
    description: `Founder profile of ${FOUNDER_NAME}, creator of TECH_DEV52 — an independent digital technology studio.`,
    path: "/founder"
  });

  const [settings, setSettings] = useState<SiteSettingsPublic>({});
  useEffect(() => {
    getSiteSettings().then(setSettings).catch(() => undefined);
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Founder"
        title={FOUNDER_NAME}
        lede="Founder of TECH_DEV52. Learn. Build. Deploy."
        breadcrumbs={[{ label: "Founder" }]}
      />
      <section className="section">
        <div className="container grid grid-2">
          <div className="prose">
            <p>
              {settings.founderBio ??
                `${FOUNDER_NAME} founded TECH_DEV52 as an independent digital technology studio. The studio takes on software, website and web application work end to end — from understanding the problem to deploying and maintaining the result.`}
            </p>
            <p>
              The operating method is in the studio's name: learn the problem properly, build in careful increments,
              and deploy with documentation, security and support treated as part of the product rather than extras.
            </p>
            <p className="muted small">
              This profile is intentionally factual. Claims about experience, certifications or client outcomes are not
              published unless they can be substantiated.
            </p>
            <div className="row mt-2">
              <Link to="/projects" className="btn btn-secondary btn-sm">See the work</Link>
              <Link to="/contact" className="btn btn-primary btn-sm">Get in touch</Link>
            </div>
          </div>
          <Card>
            <h3>Studio facts</h3>
            <ul className="muted small" style={{ paddingLeft: "1.1rem" }}>
              <li>Brand: TECH_DEV52</li>
              <li>Tagline: LEARN. BUILD. DEPLOY.</li>
              <li>Focus: software, websites, web applications, digital solutions</li>
              <li>Model: independent studio, direct client relationship</li>
            </ul>
            {settings.socialLinks && settings.socialLinks.length > 0 ? (
              <>
                <h3 className="mt-2">Elsewhere</h3>
                <ul className="footer-links">
                  {settings.socialLinks.map((link) => (
                    <li key={link.id}>
                      <a href={link.url} target="_blank" rel="noopener noreferrer nofollow">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </Card>
        </div>
      </section>
    </>
  );
}
