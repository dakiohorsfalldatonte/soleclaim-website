import type { Source } from "../content/sources";

/** Numbering helper for one page's source list: n("id") gives its footnote number. */
export function numberer(list: Source[]) {
  return (id: string) => {
    const i = list.findIndex((s) => s.id === id);
    if (i < 0) throw new Error(`Unknown source ${id}`);
    return i + 1;
  };
}

export function Cite({ n }: { n: number }) {
  return (
    <a className="cite" href={`#src-${n}`} aria-label={`Source ${n}`}>
      [{n}]
    </a>
  );
}

export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <ol className="sources">
      {sources.map((s, i) => (
        <li key={s.id} id={`src-${i + 1}`}>
          {s.text}{" "}
          <a href={s.url} target="_blank" rel="noreferrer">
            Link ↗
          </a>
        </li>
      ))}
    </ol>
  );
}

export function SourcesSection({ sources, note }: { sources: Source[]; note?: string }) {
  return (
    <section className="band-light" aria-labelledby="src-h" style={{ paddingBlock: "8px 48px" }}>
      <div className="container sources-box">
        <h2 id="src-h" style={{ fontSize: "0.9rem", marginBottom: 12, color: "var(--muted)" }}>Sources</h2>
        <SourceList sources={sources} />
        {note && <p className="muted" style={{ fontSize: "0.8rem", marginTop: 12 }}>{note}</p>}
      </div>
    </section>
  );
}
