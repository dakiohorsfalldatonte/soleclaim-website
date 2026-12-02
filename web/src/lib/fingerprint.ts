import { DEMO_FINGERPRINT_KEY } from "../config";

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer) {
  return "0x" + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Normalise a Land Registry title number: upper case, no spaces (e.g. "tgl 482193" -> "TGL482193"). */
export function normaliseTitle(title: string) {
  return title.toUpperCase().replace(/\s+/g, "");
}

/** The exact string that is fingerprinted for a registered charge. */
export function chargeMessage(title: string, chargeDateIso: string) {
  return `UKCHARGE|${normaliseTitle(title)}|${chargeDateIso}`;
}

/** Keyed fingerprint (HMAC-SHA256) of a message, computed in the browser with the demo key. */
export async function keyedFingerprint(message: string, key = DEMO_FINGERPRINT_KEY): Promise<`0x${string}`> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", k, enc.encode(message))) as `0x${string}`;
}
