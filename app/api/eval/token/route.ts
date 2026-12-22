import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { users } from "@/db/schema";
import { signToken } from "@/lib/auth";
import { CITIES, profileSchema } from "@/lib/profile";

export async function POST(req: Request) {
  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });

  const p = parsed.data;
  const [user] = await db.insert(users)
    .values({ ...p, ...CITIES[p.city], email: `eval-${randomUUID()}@test.local` })
    .returning({ id: users.id });

  return Response.json({ token: await signToken(user.id) });
}
