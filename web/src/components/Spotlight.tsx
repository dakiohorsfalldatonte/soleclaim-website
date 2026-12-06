// The spotlight: blurs and dims the page except one thing (the button to press, or the part to look at),
// with a ring and an arrow pointing at it. Shared by the Borrow guide and the site tour.
import { useEffect, useRef, useState } from "react";
import "../styles/tour.css";

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (el: Element | null, pad = 8): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
};
const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5);
/** A rounded rectangle, as an SVG path (a hole in the blur). */
function hole({ x, y, w, h }: Box, r = 14) {
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/** Blurs and dims the page except the button to press (and the result it follows), with an arrow pointing at it.
 *  The page stays scrollable, and the clear area stays clickable: the blur doesn't catch clicks there. */
export function Spotlight({ selector, context, label }: { selector: string; context?: string; label: string }) {
  const [boxes, setBoxes] = useState<{ t: Box | null; c: Box | null; vw: number; vh: number }>({ t: null, c: null, vw: 0, vh: 0 });
  const last = useRef(boxes);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = boxOf(document.querySelector(selector));
      const c = context ? boxOf(document.querySelector(context), 6) : null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const prev = last.current;
      if (!same(t, prev.t) || !same(c, prev.c) || vw !== prev.vw || vh !== prev.vh) {
        last.current = { t, c, vw, vh };
        setBoxes(last.current);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [selector, context]);

  const { t, c, vw, vh } = boxes;
  if (!t) return null;
  const onScreen = (b: Box) => b.y + b.h > 0 && b.y < vh;
  // Clear the button, plus the card it belongs to: one hole if the card holds the button, two if apart.
  const holes = !c || !onScreen(c) ? hole(t) : contains(c, t) ? hole(c, 18) : overlaps(c, t) ? hole(t) : `${hole(t)} ${hole(c, 18)}`;
  const d = `M0 0H${vw}V${vh}H0Z ${holes}`;
  // The arrow sits above the button, pointing down, unless there's no room above it.
  // When the button sits inside a box they should read, it goes beside the button instead, so it covers no text.
  const above = t.y > 120;
  const beside = !!c && contains(c, t) && t.x + t.w + 170 < vw;
  const cx = Math.min(Math.max(t.x + t.w / 2, 40), vw - 40);
  const place = beside
    ? { cls: "is-right", left: t.x + t.w + 8, top: t.y + t.h / 2 }
    : above
      ? { cls: "is-above", left: cx, top: t.y - 6 }
      : { cls: "is-below", left: cx, top: t.y + t.h + 6 };
  return (
    <>
      <div className="tour-veil" style={{ clipPath: `path(evenodd, "${d}")` }} aria-hidden />
      <div className="tour-ring" style={{ left: t.x, top: t.y, width: t.w, height: t.h }} aria-hidden />
      {onScreen(t) && (
        <div className={`tour-arrow ${place.cls}`} style={{ left: place.left, top: place.top }} aria-hidden>
          <span className="tour-label">{label}</span>
          <svg viewBox="0 0 24 40" width="24" height="40">
            <path d="M12 2v32M3 25l9 10 9-10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </>
  );
}
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contains = (a: Box, b: Box) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;

/** Bring an element into the clear part of the screen (above the guide's sheet on a phone). */
export function bringIntoView(el: HTMLElement, around?: Element | null) {
  // Show the whole box the button sits in (e.g. the receipt with its Etherscan button), if the button stays on screen.
  if (around?.contains(el)) {
    const a = around.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const shift = a.top - 100;
    const g = document.querySelector(".guide, .site-tour")?.getBoundingClientRect();
    const limit = (g && b.right > g.left && b.left < g.right ? g.top : window.innerHeight) - 30;
    if (b.bottom - shift <= limit) {
      if (Math.abs(shift) > 20) window.scrollTo({ top: window.scrollY + shift, behavior: "smooth" });
      return;
    }
  }
  const r = el.getBoundingClientRect();
  // Keep it clear of the guide itself (the sheet on a phone, the corner panel on a laptop).
  const g = document.querySelector(".guide, .site-tour")?.getBoundingClientRect();
  const under = g && r.right > g.left && r.left < g.right;
  const top = 150; // below the header, with room for the arrow above the button
  const bottom = (under ? g.top : window.innerHeight) - 40;
  if (r.top >= top + 40 && r.bottom <= bottom) return;
  const want = Math.max(top + 50, top + (bottom - top - r.height) * 0.5);
  window.scrollTo({ top: window.scrollY + r.top - want, behavior: "smooth" });
}
