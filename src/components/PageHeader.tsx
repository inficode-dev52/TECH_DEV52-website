import type { ReactNode } from "react";
import { Breadcrumbs } from "./Layout";

export function PageHeader({
  eyebrow,
  title,
  lede,
  breadcrumbs,
  children
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  breadcrumbs?: { label: string; to?: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="page-hero">
      {breadcrumbs && breadcrumbs.length > 0 ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="container">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
        {children}
      </div>
    </div>
  );
}
