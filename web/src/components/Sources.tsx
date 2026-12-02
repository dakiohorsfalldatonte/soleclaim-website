import type { Source } from "../content/sources";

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
