import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { sessionCookie, signToken } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email));

  const ok = user?.passwordHash && (await bcrypt.compare(String(body?.password ?? ""), user.passwordHash));
  if (!ok) return Response.json({ error: "Wrong email or password" }, { status: 401 });

  const token = await signToken(user.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
}
