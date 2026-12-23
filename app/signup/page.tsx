"use client";
import { useState, type FormEvent } from "react";
import { ProfileFields, button, errorText, formData, input } from "@/components/ProfileFields";

export default function Signup() {
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch("/api/auth/signup", { method: "POST", body: JSON.stringify(formData(e.currentTarget)) });
    if (res.ok) window.location.href = "/profile";
    else setError(await errorText(res));
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-md flex-col gap-3 p-6">
      <h1 className="text-2xl font-bold">Sign up</h1>
      <input name="email" type="email" placeholder="Email" required className={input} />
      <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required className={input} />
      <ProfileFields />
      <button className={button}>Create account</button>
      <p className="text-red-500">{error}</p>
      <a href="/login" className="underline">I already have an account</a>
    </form>
  );
}