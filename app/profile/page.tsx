"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ProfileFields, button, errorText, formData } from "@/components/ProfileFields";
import { BottomNav, Sidebar } from "@/components/Sidebar";

export default function Profile() {
  const [user, setUser] = useState<Record<string, any> | null>(null);
  const [message, setMessage] = useState("");

  const router = useRouter();

  useEffect(() => {
    fetch("/api/profile").then(async (res) => {
      if (res.ok) setUser(await res.json());
      else window.location.href = "/login";
    });
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch("/api/profile", { method: "PUT", body: JSON.stringify(formData(e.currentTarget)) });
    setMessage(res.ok ? "Saved" : await errorText(res));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  if (!user) return <p className="p-6">Loading...</p>;
  return (
    <div className="flex min-h-dvh pb-16 lg:pb-0">
    <Sidebar active="profile" />
    <form onSubmit={submit} className="mx-auto flex w-full max-w-md flex-col gap-3 self-start p-6">
      <h1 className="text-2xl font-bold">Profile: {user.email}</h1>
      <ProfileFields v={user} />
      <button className={button}>Save</button>
      <p>{message}</p>
      <button type="button" onClick={logout} className="underline">Log out</button>
    </form>
    <BottomNav active="profile" onCart={() => { sessionStorage.setItem("openCart", "1"); router.push("/chat"); }} />
    </div>
  );
}
