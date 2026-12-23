export async function POST() {
  return Response.json({ ok: true }, { headers: { "Set-Cookie": "token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" } });
}