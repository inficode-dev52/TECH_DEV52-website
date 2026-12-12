import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";

export default function NotFoundPage() {
  useSeo({
    title: "Page not found",
    description: "The page you requested does not exist on TECH_DEV52.",
    path: "/404",
    noIndex: true
  });

  return (
    <section className="section text-center">
      <div className="container-narrow">
        <p className="eyebrow">Error 404</p>
        <h1>This page does not exist.</h1>
        <p className="lede" style={{ margin: "0 auto 2rem" }}>
          The address may have been mistyped, or the page may have moved. Try the studio's main sections below.
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link to="/" className="btn btn-primary">Back to home</Link>
          <Link to="/projects" className="btn btn-secondary">Projects</Link>
          <Link to="/help" className="btn btn-secondary">Help centre</Link>
        </div>
      </div>
    </section>
  );
}
