import { useEffect, useState } from "react";
import { contractAddress, explorer, networkLabel, publicClient, readTotals, shortHex, type RegistryTotals } from "../lib/chain";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; block: bigint; blockTime: number; totals: RegistryTotals | null; checkedAt: number };

const POLL_MS = 12_000; // about one Sepolia block

function ago(seconds: number) {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s ago`;
  return `${Math.round(seconds / 60)} min ago`;
}

export function LiveCard() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const block = await publicClient.getBlock();
        const totals = contractAddress ? await readTotals(contractAddress) : null;
        if (!cancelled)
          setState({ status: "ok", block: block.number, blockTime: Number(block.timestamp), totals, checkedAt: Date.now() });
      } catch {
        if (!cancelled) setState((s) => (s.status === "ok" ? s : { status: "error" }));
      }
    }
    load();
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  const ok = state.status === "ok";
  const fmt = (n?: bigint) => (n === undefined ? "–" : n.toString());

  return (
    <section className="glass live-card" aria-label="Live register status on Sepolia" aria-live="polite">
      <div className="live-head">
        <span className="live-title">Register status</span>
        {state.status === "error" ? (
          <span className="pill warn"><span className="dot" /> Chain unreachable</span>
        ) : (
          <span className="pill ok"><span className={`dot${ok ? " live" : ""}`} /> {ok ? `Live on ${networkLabel}` : "Connecting"}</span>
        )}
      </div>

      <dl className="live-rows">
        <div className="live-row">
          <dt>Latest {networkLabel} block</dt>
          <dd className="num">
            {ok ? (
              <a href={explorer.block(state.block)} target="_blank" rel="noreferrer">
                #{state.block.toLocaleString("en-GB")} · {ago(now / 1000 - state.blockTime)}
              </a>
            ) : (
              "…"
            )}
          </dd>
        </div>
        <div className="live-row">
          <dt>Register contract</dt>
          <dd>
            {contractAddress ? (
              <a href={explorer.address(contractAddress)} target="_blank" rel="noreferrer">
                {shortHex(contractAddress)} ↗
              </a>
            ) : (
              <span className="pill warn">Awaiting deployment</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="live-stats">
        <div className="live-stat ok">
          <b>{fmt(ok ? state.totals?.sealed : undefined)}</b>
          <span>Pledges sealed</span>
        </div>
        <div className="live-stat bad">
          <b>{fmt(ok ? state.totals?.attempts : undefined)}</b>
          <span>Double pledges blocked</span>
        </div>
        <div className="live-stat">
          <b>{fmt(ok ? state.totals?.released : undefined)}</b>
          <span>Pledges released</span>
        </div>
      </div>

      <p className="live-foot">
        {ok
          ? `Read straight from the chain at ${new Date(state.checkedAt).toLocaleTimeString("en-GB")}. No server in between.`
          : "Reading straight from the chain. No server in between."}
        {!contractAddress && " Counts appear once the demo contract is deployed."}
      </p>
    </section>
  );
}
