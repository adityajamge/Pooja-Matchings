// Tiny PIN login. The session cookie is "<expiry>.<HMAC signature>", signed with AUTH_SECRET.
// Uses only Web Crypto, so it works in both the proxy and route handlers.

export const COOKIE = "pm_session";
export const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // stay logged in ~6 months

const enc = new TextEncoder();

async function sign(message: string): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set in the environment");
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkPin(input: string): Promise<boolean> {
  const pin = process.env.APP_PIN;
  if (!pin) throw new Error("APP_PIN is not set in the environment");
  // Compare signatures so the comparison time doesn't depend on how much of the PIN matched.
  return safeEqual(await sign("pin:" + input), await sign("pin:" + pin));
}

export async function createToken(): Promise<string> {
  const exp = String(Date.now() + MAX_AGE_SECONDS * 1000);
  return `${exp}.${await sign(exp)}`;
}

export async function verifyToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  try {
    return safeEqual(sig, await sign(exp));
  } catch {
    return false;
  }
}
