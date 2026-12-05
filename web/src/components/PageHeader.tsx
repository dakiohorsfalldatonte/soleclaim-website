import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <section className="page-header band-dark">
      <div className="aurora" aria-hidden />
      <div className="container">
        <div className="section-head" style={{ marginBottom: 0 }}>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {children && <div className="lede">{children}</div>}
        </div>
      </div>
    </section>
  );
}
