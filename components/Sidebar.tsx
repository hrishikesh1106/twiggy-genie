export const PROMPTS = ["Popular near me", "Healthy options", "Chinese under ₹300", "Something spicy under ₹300"];

export function Sidebar() {
  return (
    <nav className="hidden w-60 shrink-0 flex-col gap-1 border-r border-sand bg-white p-4 lg:flex">
      <p className="mb-4 text-2xl font-extrabold text-orange-600">twiggy</p>
      <a href="/chat" aria-current="page" className="rounded-xl bg-orange-600/10 p-3 font-semibold text-orange-600">✦ Genie</a>
      <a href="/profile" className="rounded-xl p-3 hover:bg-sand">◯ Profile</a>
    </nav>
  );
}
