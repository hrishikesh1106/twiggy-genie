export const PROMPTS = ["Order my usual","Popular near me", "Healthy options", "Chinese under ₹300", "Something spicy under ₹300"];

export function Sidebar({ active = "chat" }: { active?: "chat" | "profile" }) {
  const style = (page: string) =>
    `rounded-xl p-3 ${active === page ? "bg-orange-600/10 font-semibold text-orange-600" : "hover:bg-sand"}`;

  return (
    <nav className="hidden w-60 shrink-0 flex-col gap-1 border-r border-sand bg-white p-4 lg:flex">
      <p className="mb-4 text-2xl font-extrabold text-orange-600">twiggy</p>
      <a href="/chat" className={style("chat")}>✦ Genie</a>
      <a href="/profile" className={style("profile")}>
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="mr-1 inline h-4 w-4 align-[-2px]">
    <circle cx="12" cy="7" r="5" />
    <path d="M3 22c0-5 4-8 9-8s9 3 9 8z" />
  </svg>
  Profile
</a>
    </nav>
  );
}