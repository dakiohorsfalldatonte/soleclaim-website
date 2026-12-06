// The SoleClaim mark, geometry identical to brand/soleclaim-mark.svg (fitted to the master logo).
// `animated` draws it in once; the end state is exactly the master logo.

const S_PATH = "M 811 340.5 H 601 A 87.875 87.875 0 0 0 601 516.25 H 735.5 A 87.875 87.875 0 0 1 735.5 692 H 525.5";
const RING_PATH = "M 996.30 227.58 A 437 437 0 1 0 1004.71 794.55";
// The same white C ring as a closed shape (radius 417 to 457, same cut angles), so it can carry a border.
const RING_SHAPE = "M 1011.33 214.38 A 457 457 0 1 0 1020.12 807.30 L 989.30 781.81 A 417 417 0 1 1 981.28 240.78 Z";

type Props = { size?: number; animated?: boolean; title?: string };

export function Mark({ size = 32, animated = false, title = "SoleClaim" }: Props) {
  return (
    <svg
      className={animated ? "mark-anim" : "mark"}
      width={size}
      height={size}
      viewBox="211 59 914 914"
      role="img"
      aria-label={title}
      style={{ overflow: "visible" }}
    >
      <circle className="disc" cx="668" cy="516" r="417.5" fill="#2562E1" />
      {animated ? (
        <path className="ring" d={RING_PATH} pathLength={1} fill="none" stroke="#FFFFFF" strokeWidth="40" strokeLinecap="butt" />
      ) : (
        // The white C with a thin black border all round it, so it doesn't merge into a white page.
        // paint-order puts the border under the white, so only the outer 1px shows and the C keeps
        // its full width. Dark mode sets --mark-edge to transparent: the logo is then exactly the original.
        <path
          d={RING_SHAPE}
          fill="#FFFFFF"
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          paintOrder="stroke"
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
