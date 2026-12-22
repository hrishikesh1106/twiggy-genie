import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { CITIES, profileSchema } from "@/lib/profile";

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { passwordHash, ...safe } = user;
  return Response.json(safe);
}

export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });

  const p = parsed.data;
  await db.update(users).set({ ...p, ...CITIES[p.city] }).where(eq(users.id, user.id));
  return Response.json({ ok: true });
}
