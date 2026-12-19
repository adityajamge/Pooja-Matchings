import { cookies } from "next/headers";
import { COOKIE, verifyToken } from "./auth";

/** Call at the top of every API route. Returns a 401 response when not logged in, else null. */
export async function requireAuth(): Promise<Response | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (await verifyToken(token)) return null;
  return Response.json({ error: "Not logged in" }, { status: 401 });
}
