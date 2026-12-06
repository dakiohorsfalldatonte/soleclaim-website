// The SoleClaim mark, geometry identical to brand/soleclaim-mark.svg (fitted to the master logo).
// `animated` draws it in once; the end state is exactly the master logo.

const S_PATH = "M 811 340.5 H 601 A 87.875 87.875 0 0 0 601 516.25 H 735.5 A 87.875 87.875 0 0 1 735.5 692 H 525.5";
const RING_PATH = "M 996.30 227.58 A 437 437 0 1 0 1004.71 794.55";
// Outer edge of the ring (radius 458, same cut angles as the ring: -41.3 and +39.6 degrees).
const RING_EDGE = "M 1012.08 213.72 A 458 458 0 1 0 1020.90 807.94";

type Props = { size?: number; animated?: boolean; title?: string };

export function Mark({ size = 32, animated = false, title = "SoleClaim" }: Props) {
  return (
    <svg className={animated ? "mark-anim" : "mark"} width={size} height={size} viewBox="205 53 926 926" role="img" aria-label={title}>
      <circle className="disc" cx="668" cy="516" r="417.5" fill="#2562E1" />
      <path className="ring" d={RING_PATH} pathLength={1} fill="none" stroke="#FFFFFF" strokeWidth="40" strokeLinecap="butt" />
      {/* A crisp 1px dark line just outside the white ring, so the ring stays visible on light
          pages; transparent on dark ones (--mark-edge). Outer edge only, so the white keeps its width. */}
      {!animated && (
        <path
          d={RING_EDGE}
          fill="none"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          style={{ stroke: "var(--mark-edge, transparent)" }}
        />
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path className="s-line" d={S_PATH} pathLength={1} stroke="#FFFFFF" strokeWidth="125" />
        <path className="s-line" d={S_PATH} pathLength={1} stroke="#2562E1" strokeWidth="45" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      Sole<span className="claim">Claim</span>
    </span>
  );
}
