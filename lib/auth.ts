import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

const MAX_AGE = 60 * 60 * 24 * 60; // 60 days

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
}

export function signToken(userId: number) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `token=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}${secure}`;
}

// Accepts "Authorization: Bearer <token>" (MCP, tests) or the session cookie (web app)
export async function getUser(req: Request) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  const cookie = req.headers.get("cookie")?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
  const token = bearer ?? cookie;
  if (!token) return null;

  let userId: number;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    userId = Number(payload.sub);
  } catch {
    return null;
  }
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  return user ?? null;
}
