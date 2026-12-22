import { cookies } from "next/headers";
import { sessions, sweep } from "../../../lib/session";
export async function GET(req: Request) {
  if (
    process.env.VERCEL ||
    process.env.PATCH_TEST_HOSTED === "1" ||
    new URL(req.url).hostname !== "localhost"
  )
    return new Response("Live sign-in is available only on localhost.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  sweep();
  const s = sessions.get((await cookies()).get("patch")?.value ?? "");
  if (!s?.login || s.pending)
    return new Response("Sign-in expired. Return to the cart and reconnect.", {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  const login = s.login;
  s.login = undefined;
  s.pending = true;
  try {
    const provider = await login.finish(new URL(req.url));
    await s.live(provider);
  } catch {
    s.engine.message = s.engine.provider.live
      ? "Signed in, but the saved locations could not be read. Disconnect and retry."
      : "Couldn’t complete sign-in or discover the required Instamart tools. Please try again.";
  } finally {
    s.pending = false;
  }
  return new Response(null, {
    status: 303,
    headers: { Location: "/#verify", "Cache-Control": "no-store" },
  });
}
