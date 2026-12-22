import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import { sessionCookie, signToken } from "@/lib/auth";
import { CITIES, signupSchema } from "@/lib/profile";

export async function POST(req: Request) {
  const parsed = signupSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });

  const { password, ...p } = parsed.data;
  const [user] = await db.insert(users)
    .values({ ...p, ...CITIES[p.city], passwordHash: await bcrypt.hash(password, 10) })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) return Response.json({ error: "Email already registered" }, { status: 409 });

  const token = await signToken(user.id);
  return Response.json({ token }, { status: 201, headers: { "Set-Cookie": sessionCookie(token) } });
}
