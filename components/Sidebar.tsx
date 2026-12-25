import Link from "next/link";

export const PROMPTS = ["Order my usual","Popular near me", "Healthy options", "Chinese under ₹300", "Something spicy under ₹300"];

export function Sidebar({ active = "chat" }: { active?: "chat" | "profile" }) {
  const style = (page: string) =>
    `rounded-xl p-3 ${active === page ? "bg-orange-600/10 font-semibold text-orange-600" : "hover:bg-sand"}`;

  return (
    <nav className="hidden w-60 shrink-0 flex-col gap-1 border-r border-sand bg-white p-4 lg:flex">
      <p className="mb-4 text-2xl font-extrabold text-orange-600">twiggy</p>
      <Link href="/chat" className={style("chat")}>✦ Genie</Link>
      <Link href="/profile" className={style("profile")}>
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="mr-1 inline h-4 w-4 align-[-2px]">
    <circle cx="12" cy="7" r="5" />
    <path d="M3 22c0-5 4-8 9-8s9 3 9 8z" />
  </svg>
  Profile
</Link>
    </nav>
  );
}

const ICONS = {
  genie: "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z",
  cart: "M3 4h2.5l2.4 11h10.3l2.3-8H7M9 20a1 1 0 1 0 0-.1M17 20a1 1 0 1 0 0-.1",
  profile: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22c0-5 4-8 9-8s9 3 9 8",
};

// Phone navigation: tabs at the bottom
export function BottomNav({ active, count = 0, onGenie, onCart }: { active: keyof typeof ICONS; count?: number; onGenie?: () => void; onCart: () => void }) {
  const tab = (name: keyof typeof ICONS) => `flex flex-1 flex-col items-center gap-1 py-2 text-xs font-semibold ${active === name ? "text-orange-600" : "text-gray-500"}`;
  const icon = (name: keyof typeof ICONS) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-6 w-6"><path d={ICONS[name]} /></svg>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 border-t border-sand bg-white lg:hidden">
      <Link href="/chat" onClick={onGenie} className={tab("genie")}>{icon("genie")}Genie</Link>
      <button type="button" onClick={onCart} className={tab("cart")}>
        <span className="relative">{icon("cart")}{count > 0 && <span className="absolute -top-1 -right-2 rounded-full bg-orange-600 px-1.5 text-[10px] text-white">{count}</span>}</span>
        Cart
      </button>
      <Link href="/profile" className={tab("profile")}>{icon("profile")}Profile</Link>
    </nav>
  );
}
