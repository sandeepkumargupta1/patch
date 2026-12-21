import { cookies } from "next/headers";
import { sessions, sweep, createSession } from "../../../lib/session";
import { Login } from "../../../lib/auth";
const reply = (o: unknown, status = 200) =>
  Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  if (
    req.headers.get("origin") !== origin ||
    !/^http(s)?:\/\/localhost(:\d+)?$/.test(origin) ||
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("x-patch") !== "1"
  )
    return reply({}, 403);
  sweep();
  const jar = await cookies(),
    id = jar.get("patch")?.value;
  const s = id ? sessions.get(id) : undefined;
  try {
    const body = await req.json();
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
