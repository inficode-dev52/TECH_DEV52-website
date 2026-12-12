import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getPublishedServices } from "../services/database";
import type { ServiceRecord } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Card, EmptyState, Reveal, SkeletonCard } from "../components/ui";
import { ArrowRightIcon } from "../components/Icons";

export default function ServicesPage() {
  useSeo({
    title: "Services",
    description:
      "Services offered by TECH_DEV52: websites, web applications, software development and digital solutions — designed, built and deployed end to end.",
    path: "/services"
  });

  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<(ServiceRecord & { id: string })[]>([]);

  useEffect(() => {
    let active = true;
    getPublishedServices()
      .then((s) => active && setServices(s))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Services"
        title="What TECH_DEV52 builds"
        lede="Focused engagements, delivered end to end: design, development, deployment and support."
        breadcrumbs={[{ label: "Services" }]}
      />
      <section className="section">
        <div className="container">
          {loading ? (
            <div className="grid grid-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : services.length === 0 ? (
            <EmptyState
              title="Service details coming soon"
              body="Published services will appear here. In the meantime, the studio takes on websites, web applications and custom software."
              action={<Link to="/contact" className="btn btn-secondary">Enquire about a project</Link>}
            />
          ) : (
            <div className="grid grid-3">
              {services.map((service, i) => (
                <Reveal key={service.id} delay={i * 80}>
                  <Card className="card-hover">
                    <h3>{service.title}</h3>
                    <p className="muted">{service.description}</p>
                    {service.deliverables && service.deliverables.length > 0 ? (
                      <ul className="muted small" style={{ paddingLeft: "1.1rem", marginBottom: 0 }}>
                        {service.deliverables.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    ) : null}
                  </Card>
                </Reveal>
              ))}
            </div>
          )}
          <div className="mt-3 text-center">
            <Link to="/contact" className="btn btn-accent">
              Start a conversation <ArrowRightIcon width={16} height={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
