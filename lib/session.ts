import { Engine } from "./engine";
import { actions, portions, scenarios } from "./model";
import { SimulatedReplayMCPProvider } from "./replay";
import { RateLimit } from "./providers";
import type { Login } from "./auth";
import type { IMCPProvider } from "./providers";
const memory = globalThis as typeof globalThis & {
  patch?: Map<string, Session>;
  patchTimer?: NodeJS.Timeout;
};
export const sessions = (memory.patch ??= new Map<string, Session>());
export function sweep() {
  for (const [id, s] of sessions)
    if (!s.pending && s.expiry < Date.now()) {
      sessions.delete(id);
      void s.engine.provider.close?.().catch(() => {});
    }
}
if (!memory.patchTimer) memory.patchTimer = setInterval(sweep, 60000).unref();
export class Session {
  version = crypto.randomUUID() as string;
  pending = false;
  expiry = Date.now() + 1800000;
  login?: Login;
  constructor(public engine: Engine) {}
  view() {
    return { ...this.engine.view(), version: this.version };
  }
  async run(body: unknown, connect: () => Promise<string>) {
    const a = actions.parse(body);
    if (this.pending || a.version !== this.version) throw Error();
    this.pending = true;
    this.version = crypto.randomUUID();
    this.expiry = Date.now() + 1800000;
    const e = this.engine;
    try {
      this.login = undefined;
      if (["visit", "reset", "exit", "connect"].includes(a.action)) {
        if (
          (e.unsafe && !a.ack) ||
          (e.provider.live && a.action !== "exit") ||
          (!e.provider.live && a.action === "exit")
        )
          throw Error();
        if (a.action === "connect") return { url: await connect() };
        if (a.action === "visit" && e.stage !== "verified") throw Error();
        const i = a.action === "reset" ? (a.index ?? e.scenario) : 0;
        if (!scenarios[i]) throw Error();
        await e.provider.close?.().catch(() => {});
        this.engine = await new Engine(
          new SimulatedReplayMCPProvider(i),
          i,
        ).init();
        if (a.action === "visit") {
          this.engine.previous = portions(e.ledger);
          this.engine.plan = { ...this.engine.plan, n: this.engine.previous };
          this.engine.stage = "planning";
        }
      } else await e.act(a);
    } catch (error) {
      if (error instanceof RateLimit) e.message = error.message;
      else
        e.message =
          e.provider.live || a.action === "connect"
            ? "Couldn’t verify Instamart. Review your cart or reconnect through Demo tools."
            : "This action is unavailable. Review the current cart.";
    } finally {
      this.pending = false;
    }
    return this.view();
  }
  async live(p: IMCPProvider) {
    this.engine = new Engine(p);
    this.version = crypto.randomUUID();
    await this.engine.init();
  }
}
export async function createSession() {
  const s = new Session(
    await new Engine(new SimulatedReplayMCPProvider()).init(),
  );
  const id = crypto.randomUUID();
  sessions.set(id, s);
  return { s, id };
}
