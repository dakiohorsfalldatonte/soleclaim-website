// Off-chain storage for the interactive demo: loan applications, notifications, rate-limit counters
// and the lenders' transaction queue. Upstash Redis in production (connected through Vercel's
// Storage tab, which sets KV_REST_API_URL / KV_REST_API_TOKEN). On a local test chain it falls back
// to memory, which is fine for one dev server but not for Vercel's many short-lived instances.
//
// Nothing here goes on-chain: company names, addresses and values stay in this store.
import { Redis } from "@upstash/redis";

export interface Store {
  kind: "redis" | "memory";
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSec?: number): Promise<void>;
  del(key: string): Promise<void>;
  hget<T>(key: string, field: string): Promise<T | null>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hgetall<T>(key: string): Promise<Record<string, T>>;
  hlen(key: string): Promise<number>;
  /** Counter that resets ttlSec after its first hit (fixed window). */
  hit(key: string, ttlSec: number): Promise<number>;
  /** Set only if absent, with an expiry: a simple lock. */
  setnx(key: string, value: string, ttlMs: number): Promise<boolean>;
}

const env = (k: string) => (process.env[k] ?? "").trim();

function redisStore(url: string, token: string): Store {
  const r = new Redis({ url, token });
  return {
    kind: "redis",
    get: (k) => r.get(k),
    set: async (k, v, ttl) => {
      await (ttl ? r.set(k, v, { ex: ttl }) : r.set(k, v));
    },
    del: async (k) => {
      await r.del(k);
    },
    hget: (k, f) => r.hget(k, f),
    hset: async (k, f, v) => {
      await r.hset(k, { [f]: v });
    },
    hgetall: async <T>(k: string) => ((await r.hgetall<Record<string, T>>(k)) ?? {}) as Record<string, T>,
    hlen: (k) => r.hlen(k),
    hit: async (k, ttl) => {
      const [n] = await r.multi().incr(k).expire(k, ttl, "NX").exec<[number, number]>();
      return n;
    },
    setnx: async (k, v, ttlMs) => (await r.set(k, v, { nx: true, px: ttlMs })) === "OK",
  };
}

function memoryStore(): Store {
  const data = new Map<string, { v: unknown; until?: number }>();
  const live = (k: string) => {
    const e = data.get(k);
    if (e?.until && e.until < Date.now()) {
      data.delete(k);
      return undefined;
    }
    return e;
  };
  const copy = <T>(v: unknown) => (v === undefined ? null : (JSON.parse(JSON.stringify(v)) as T));
  const hash = (k: string) => {
    let e = live(k);
    if (!e) data.set(k, (e = { v: {} }));
    return e.v as Record<string, unknown>;
  };
  return {
    kind: "memory",
    get: async (k) => copy(live(k)?.v),
    set: async (k, v, ttl) => void data.set(k, { v: copy(v), until: ttl ? Date.now() + ttl * 1000 : undefined }),
    del: async (k) => void data.delete(k),
    hget: async (k, f) => copy(hash(k)[f]),
    hset: async (k, f, v) => void (hash(k)[f] = copy(v)),
    hgetall: async (k) => copy(hash(k)) ?? {},
    hlen: async (k) => Object.keys(hash(k)).length,
    hit: async (k, ttl) => {
      const e = live(k);
      const n = ((e?.v as number) ?? 0) + 1;
      data.set(k, { v: n, until: e?.until ?? Date.now() + ttl * 1000 });
      return n;
    },
    setnx: async (k, v, ttlMs) => {
      if (live(k)) return false;
      data.set(k, { v, until: Date.now() + ttlMs });
      return true;
    },
  };
}

let cached: Store | null | undefined;

/** The store, or null when production has no Redis connected yet. */
export function store(): Store | null {
  if (cached !== undefined) return cached;
  const url = env("KV_REST_API_URL") || env("UPSTASH_REDIS_REST_URL");
  const token = env("KV_REST_API_TOKEN") || env("UPSTASH_REDIS_REST_TOKEN");
  if (url && token) cached = redisStore(url, token);
  else if (env("CHAIN") === "local" || env("ALLOW_MEMORY_STORE") === "1") cached = memoryStore();
  else cached = null;
  return cached;
}
