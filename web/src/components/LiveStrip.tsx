import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { VERIFIED_SOURCE } from "../config";
import { contractAddress, explorer, networkLabel, readSnapshot, type RegisterSnapshot } from "../lib/net";

const POLL_MS = 12_000; // about one Sepolia block

/** A glass strip of live numbers read straight from the public chain: the transparency, made visible. */
export function LiveStrip() {
  const [snap, setSnap] = useState<RegisterSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stop = false;
    const load = () => {
      if (document.hidden) return;
      readSnapshot()
        .then((s) => !stop && (setSnap(s), setFailed(false)))
        .catch(() => !stop && setFailed(true));
    };
    load();
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stop = true;
      clearInterval(poll);
      clearInterval(tick);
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
