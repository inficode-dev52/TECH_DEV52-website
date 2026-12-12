import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useSeo } from "../hooks/useSeo";
import { useAuth } from "../hooks/useAuth";
import { getPublishedProjects, getPublishedServices, getSiteSettings } from "../services/database";
import type { ProjectRecord, ServiceRecord, SiteSettingsPublic } from "../types";
import { Card, EmptyState, Reveal, SkeletonCard } from "../components/ui";
import { ArrowRightIcon, CodeIcon, LayersIcon, ShieldIcon } from "../components/Icons";
import { FOUNDER_NAME } from "../lib/config";

function HeroBrand() {
  const containerRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const words = containerRef.current?.querySelectorAll(".hero-word");
    if (!words || words.length === 0) return;
    if (reduced) {
      gsap.set(words, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      words,
      { opacity: 0, y: 46, rotateX: -35 },
      { opacity: 1, y: 0, rotateX: 0, duration: 0.9, stagger: 0.12, ease: "power3.out", delay: 0.15 }
    );
    return () => {
      tween.kill();
    };
  }, []);

  return (
    <h1 ref={containerRef} aria-label="Technology, thoughtfully engineered.">
      <span className="hero-word" aria-hidden="true">Technology,</span>{" "}
      <span className="hero-word hero-accent" aria-hidden="true">thoughtfully</span>{" "}
      <span className="hero-word" aria-hidden="true">engineered.</span>
    </h1>
  );
}

export default function HomePage() {
  useSeo({
    title: "TECH_DEV52",
    description:
      "TECH_DEV52 is an independent digital technology studio by Kunal Jadhav — software, websites, web applications and digital solutions. LEARN. BUILD. DEPLOY.",
    path: "/",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "TECH_DEV52",
      slogan: "LEARN. BUILD. DEPLOY.",
      founder: { "@type": "Person", name: FOUNDER_NAME },
      url: "https://techdev52.com"
    }
  });

  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<(ProjectRecord & { id: string })[]>([]);
  const [services, setServices] = useState<(ServiceRecord & { id: string })[]>([]);
  const [settings, setSettings] = useState<SiteSettingsPublic>({});

  useEffect(() => {
    let active = true;
    Promise.all([getPublishedProjects(), getPublishedServices(), getSiteSettings()])
      .then(([p, s, cfg]) => {
        if (!active) return;
        setProjects(p.slice(0, 3));
        setServices(s.slice(0, 6));
        setSettings(cfg);
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="eyebrow">Independent digital technology studio</span>
          <HeroBrand />
          <p className="lede">
            {settings.homeIntro ??
              "TECH_DEV52 is the studio of Kunal Jadhav — designing and building software, websites and web applications with a focus on craft, clarity and reliability."}
          </p>
          <div className="hero-actions">
            <Link to="/contact" className="btn btn-accent">
              Start a project <ArrowRightIcon width={16} height={16} />
            </Link>
            <Link to="/projects" className="btn btn-secondary">
              View projects
            </Link>
          </div>
          <div className="tagline-strip" aria-label="Tagline">
            <span>Learn</span>
            <span>Build</span>
            <span>Deploy</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <span className="eyebrow">Featured work</span>
          <h2>Selected projects</h2>
          {loading ? (
            <div className="grid grid-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              title="Projects coming soon"
              body="Published projects will appear here once they are added through the studio CMS."
              action={
                <Link to="/contact" className="btn btn-secondary">
                  Discuss your project
                </Link>
              }
            />
          ) : (
            <div className="grid grid-3">
              {projects.map((project, i) => (
                <Reveal key={project.id} delay={i * 90}>
                  <Link to={`/projects/${project.slug}`} className="card card-hover project-card" style={{ color: "inherit" }}>
                    <div className="project-thumb">
                      {project.thumbnailUrl ? (
                        <img src={project.thumbnailUrl} alt="" loading="lazy" />
                      ) : (
                        <CodeIcon width={44} height={44} />
                      )}
                    </div>
                    <h3>{project.title}</h3>
                    <p className="project-desc">{project.shortDescription}</p>
                    {project.techStack?.length ? (
                      <ul className="tech-list">
                        {project.techStack.slice(0, 4).map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    ) : null}
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
          <div className="mt-2">
            <Link to="/projects" className="btn btn-secondary btn-sm">
              All projects <ArrowRightIcon width={15} height={15} />
            </Link>
          </div>
        </div>
      </section>

      <hr className="hr" />

      <section className="section">
        <div className="container">
          <span className="eyebrow">What we do</span>
          <h2>Services</h2>
          {loading ? (
            <div className="grid grid-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : services.length === 0 ? (
            <div className="grid grid-3">
              {[
                { title: "Websites", body: "Fast, accessible marketing sites with careful typography and structure." },
                { title: "Web applications", body: "Real products with authentication, databases and trusted backends." },
                { title: "Software & digital solutions", body: "Practical tooling built around the way you actually work." }
              ].map((s) => (
                <Card key={s.title}>
                  <h3>{s.title}</h3>
                  <p className="muted">{s.body}</p>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-3">
              {services.map((service, i) => (
                <Reveal key={service.id} delay={i * 80}>
                  <Card className="card-hover" >
                    <h3>{service.title}</h3>
                    <p className="muted">{service.description}</p>
                  </Card>
                </Reveal>
              ))}
            </div>
          )}
          <div className="mt-2">
            <Link to="/services" className="btn btn-secondary btn-sm">
              Explore services
            </Link>
          </div>
        </div>
      </section>

      <hr className="hr" />

      <section className="section">
        <div className="container grid grid-2">
          <Reveal>
            <span className="eyebrow">The studio</span>
            <h2>{settings.aboutIntro ?? "A one-person studio with production standards"}</h2>
            <p className="muted">
              TECH_DEV52 works end to end — from the first conversation about a problem to deployed, maintained
              software. No inflated promises, no invented track record: the work and the process speak.
            </p>
            <Link to="/about" className="btn btn-secondary btn-sm">
              About the studio
            </Link>
          </Reveal>
          <Reveal delay={120}>
            <div className="grid grid-2">
              <Card>
                <LayersIcon />
                <h3 className="mt-1">Design to deploy</h3>
                <p className="muted small mb-0">Design, build, testing and deployment handled as one workflow.</p>
              </Card>
              <Card>
                <ShieldIcon />
                <h3 className="mt-1">Security-first</h3>
                <p className="muted small mb-0">Least-privilege access, verified backends and honest privacy practice.</p>
              </Card>
            </div>
          </Reveal>
        </div>
      </section>

      <hr className="hr" />

      <section className="section">
        <div className="container">
          <span className="eyebrow">Founder</span>
          <div className="grid grid-2">
            <Reveal>
              <h2>{FOUNDER_NAME}</h2>
              <p className="muted">
                {settings.founderBio ??
                  "Founder of TECH_DEV52. Works across the full stack of the studio's projects — learning in public, building with care, and shipping what is promised."}
              </p>
              <Link to="/founder" className="btn btn-secondary btn-sm">
                Founder profile
              </Link>
            </Reveal>
            <Reveal delay={100}>
              <span className="eyebrow">Process</span>
              <ol className="stack" style={{ paddingLeft: "1.2rem", margin: 0 }}>
                {(settings.processSteps ?? [
                  { id: "1", title: "Learn", body: "Understand the problem, constraints and users before anything else." },
                  { id: "2", title: "Build", body: "Design and develop in small, reviewable increments." },
                  { id: "3", title: "Deploy", body: "Ship to production with monitoring, documentation and a handover." }
                ]).map((step) => (
                  <li key={step.id}>
                    <strong>{step.title}.</strong> <span className="muted">{step.body}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="card" style={{ background: "var(--navy)", borderColor: "var(--navy)", color: "var(--white)", textAlign: "center", padding: "3rem 1.5rem" }}>
            <h2 style={{ color: "var(--white)" }}>Have something to build?</h2>
            <p style={{ color: "#b9c1d4", maxWidth: "52ch", margin: "0 auto 1.5rem" }}>
              Tell us about the project. You will get a direct, honest answer about scope, timeline and fit.
            </p>
            {user ? (
              <Link to="/dashboard/tickets/new" className="btn btn-accent">
                Send an enquiry
              </Link>
            ) : (
              <div className="row" style={{ justifyContent: "center" }}>
                <Link to="/contact" className="btn btn-accent">
                  Contact the studio
                </Link>
                <Link to="/signup" className="btn btn-secondary">
                  Create an account
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
