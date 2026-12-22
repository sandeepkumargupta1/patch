import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { Engine } from "./engine";
import { SimulatedReplayMCPProvider } from "./replay";
import { Session } from "./session";

// This module has no live provider, OAuth state or credentials.
declare const __PATCH_REPLAY_KEY__: string;
const production = "https://patch-snowy.vercel.app";

export function cartMode(req: Request) {
  const origin = req.headers.get("origin");
  const url = new URL(req.url);
  if (!origin || origin !== url.origin || req.headers.get("host") !== url.host)
    return null;
  if (url.hostname === "localhost" && !process.env.VERCEL)
    return process.env.PATCH_TEST_HOSTED === "1" ? "replay" : "local";
  if (url.protocol !== "https:") return null;
  const domains = [
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  return origin === production || domains.includes(url.host) ? "replay" : null;
}

export async function freshReplay() {
  return new Session(await new Engine(new SimulatedReplayMCPProvider()).init());
}

function snapshot(s: Session) {
  const { provider, exhausted, log, ...state } = s.engine;
  if (
    !(provider instanceof SimulatedReplayMCPProvider) ||
    provider.live ||
    s.login ||
    s.pending
  )
    throw Error("Only completed replay actions can be saved");
  return {
    version: s.version,
    expiry: s.expiry,
    state,
    exhausted: [...exhausted],
    log: log.slice(-32),
    stock: {
      rows: provider.rows,
      writes: provider.writes,
      searched: provider.searched,
      external: provider.external,
      caps: provider.pool.map((item) => item.cap),
    },
  };
}

// Only decode authenticated, server-created snapshots. The browser never
// supplies a replacement list. Stale cookies cannot be used for live actions.
export function sealReplay(s: Session, key = __PATCH_REPLAY_KEY__) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
  const bytes = deflateRawSync(Buffer.from(JSON.stringify(snapshot(s))));
  const value = Buffer.concat([
    iv,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
  if (value.length > 3900) throw Error("Replay exceeds cookie size");
  return value;
}

export function restoreReplay(value?: string, key = __PATCH_REPLAY_KEY__) {
  if (!value || value.length > 3900) return;
  try {
    const data = Buffer.from(value, "base64url");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(key, "hex"),
      data.subarray(0, 12),
    );
    cipher.setAuthTag(data.subarray(-16));
    const bytes = Buffer.concat([
      cipher.update(data.subarray(12, -16)),
      cipher.final(),
    ]);
    const saved: ReturnType<typeof snapshot> = JSON.parse(
      inflateRawSync(bytes, { maxOutputLength: 131072 }).toString(),
    );
    if (saved.expiry <= Date.now()) return;
    const p = new SimulatedReplayMCPProvider(saved.state.scenario);
    const { caps, ...stock } = saved.stock;
    Object.assign(p, stock);
    p.pool.forEach((item, i) => {
      item.cap = caps[i];
    });
    const e = new Engine(p, saved.state.scenario);
    Object.assign(e, saved.state, {
      log: saved.log,
      exhausted: new Set(saved.exhausted),
    });
    const session = new Session(e);
    session.version = saved.version;
    session.expiry = saved.expiry;
    return session;
  } catch {
    return;
  }
}
