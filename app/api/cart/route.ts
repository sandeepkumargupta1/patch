import { cookies } from "next/headers";
import { sessions, sweep, createSession } from "../../../lib/session";
import { Login } from "../../../lib/auth";
import {
  cartMode,
  freshReplay,
  restoreReplay,
  sealReplay,
} from "../../../lib/hosted-replay";
const reply = (o: unknown, status = 200) =>
  Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  const mode = cartMode(req);
  if (
    !mode ||
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("x-patch") !== "1"
  )
    return reply({}, 403);
  const jar = await cookies();
  try {
    const body = await req.json();
    if (mode === "replay") {
      if (["connect", "address", "verify", "exit"].includes(body.action))
        return reply({}, 403);
      const secure = origin.startsWith("https:");
      const cookie = secure ? "__Secure-patch-replay" : "patch-replay";
      let session = restoreReplay(jar.get(cookie)?.value);
      if (body.action === "open" || body.action === "restart") {
        if (session) return reply({ ...session.view(), hosted: true });
        session = await freshReplay();
      } else {
        if (!session) return reply({}, 410);
        await session.run(body, async () => {
          throw Error("Local sign-in only");
        });
      }
      jar.set(cookie, sealReplay(session), {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/api/cart",
        maxAge: 1800,
      });
      return reply({ ...session.view(), hosted: true });
    }
    sweep();
    const id = jar.get("patch")?.value;
    const s = id ? sessions.get(id) : undefined;
    if (body.action === "open" || (body.action === "restart" && !s)) {
      if (s) return s.pending ? reply({}, 409) : reply(s.view());
      if (id && body.action !== "restart") return reply({}, 410);
      const created = await createSession();
      jar.set("patch", created.id, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https"),
        path: "/",
      });
      return reply(created.s.view());
    }
    if (!s) return reply({}, 410);
    return reply(
      await s.run(body, async () => {
        s.login = new Login(origin);
        return s.login.begin();
      }),
    );
  } catch {
    return reply({}, 409);
  }
}
