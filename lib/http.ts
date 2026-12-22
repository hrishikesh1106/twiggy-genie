import { getUser } from "./auth";
import { CommerceError, type User } from "./commerce";

export async function withUser(req: Request, fn: (user: User) => Promise<unknown>) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return Response.json(await fn(user));
  } catch (e) {
    if (e instanceof CommerceError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
