"use client";
import { useState, type FormEvent } from "react";
import { button, errorText, input } from "@/components/ProfileFields";

export default function Login() {
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    const res = await fetch("/api/auth/login", { method: "POST", body });
    if (res.ok) window.location.href = "/profile";
    else setError(await errorText(res));
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-md flex-col gap-3 p-6">
      <h1 className="text-2xl font-bold">Log in</h1>
      <input name="email" type="email" placeholder="Email" required className={input} />
      <input name="password" type="password" placeholder="Password" required className={input} />
      <button className={button}>Log in</button>
      <p className="text-red-500">{error}</p>
      <a href="/signup" className="underline">Create an account</a>
    </form>
  );
}