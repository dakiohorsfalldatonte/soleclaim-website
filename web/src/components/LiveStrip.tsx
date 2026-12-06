import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { VERIFIED_SOURCE } from "../config";
import { contractAddress, explorer, networkLabel, readSnapshot, type RegisterSnapshot } from "../lib/net";

const POLL_MS = 12_000; // about one Sepolia block
const CACHE = "soleclaim-live"; // last numbers this visitor saw, shown at once on the next visit

function cached(): RegisterSnapshot | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || "null");
    if (!c || c.contract !== contractAddress) return null;
    return { block: BigInt(c.block), blockTime: c.blockTime, sealed: BigInt(c.sealed), attempts: BigInt(c.attempts), released: BigInt(c.released) };
  } catch {
    return null;
  }
}
function remember(s: RegisterSnapshot) {
  try {
    const { block, blockTime, sealed, attempts, released } = s;
    localStorage.setItem(CACHE, JSON.stringify({ contract: contractAddress, block: `${block}`, blockTime, sealed: `${sealed}`, attempts: `${attempts}`, released: `${released}` }));
  } catch {
    /* storage blocked: just no instant numbers next time */
  }
}

/** A glass strip of live numbers read straight from the public chain: the transparency, made visible. */
export function LiveStrip() {
  const [snap, setSnap] = useState<RegisterSnapshot | null>(cached);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stop = false;
    let busy = false;
    const load = () => {
      if (document.hidden || busy) return;
      busy = true;
      readSnapshot()
        .then((s) => !stop && (setSnap(s), setFailed(false), remember(s)))
        .catch(() => !stop && setFailed(true))
        .finally(() => (busy = false));
    };
    load();
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    // A tab opened in the background reads as soon as it is shown, not at the next poll.
    document.addEventListener("visibilitychange", load);
    return () => {
      stop = true;
      clearInterval(poll);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const age = snap ? Math.max(0, Math.round(now / 1000 - snap.blockTime)) : 0;
  const v = (n?: bigint) => (n === undefined ? "–" : n.toLocaleString("en-GB"));

  return (
    <section className="glass live-strip" aria-label={`Live register on ${networkLabel}`} aria-live="polite">
      <span className="live-label" style={failed && !snap ? { color: "var(--warn)" } : undefined}>
        <span className={`dot${snap ? " live" : ""}`} />
        {failed && !snap ? "Chain unreachable" : `Live on ${networkLabel}`}
      </span>
      <div className="live-item">
        <b>
          {snap ? (
            <a href={explorer.block(snap.block)} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>
              #{snap.block.toLocaleString("en-GB")}
            </a>
          ) : (
            "…"
          )}
        </b>
        <span>Latest block{snap ? ` · ${age < 60 ? `${age}s` : `${Math.round(age / 60)} min`} ago` : ""}</span>
      </div>
      <div className="live-item ok">
        <b>{v(snap?.sealed)}</b>
        <span>Pledges sealed</span>
      </div>
      <div className="live-item bad">
        <b>{v(snap?.attempts)}</b>
        <span>Double pledges blocked</span>
      </div>
      <div className="live-links">
        {contractAddress && (
          <a href={explorer.address(contractAddress)} target="_blank" rel="noreferrer">
            Contract ↗
          </a>
        )}
        {VERIFIED_SOURCE && (
          <a href={VERIFIED_SOURCE.etherscan} target="_blank" rel="noreferrer">
            ✓ Verified source ↗
          </a>
        )}
        <Link to="/register">Every record →</Link>
      </div>
    </section>
  );
}
