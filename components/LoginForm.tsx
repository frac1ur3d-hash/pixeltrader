"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const r = await fetch("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    if (!r.ok) { setErr((await r.json()).error ?? "Login failed."); return; }
    router.push("/dashboard");
  }
  return (
    <form onSubmit={submit} className="space-y-3 max-w-sm">
      <input name="email" type="email" required placeholder="Email" className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2" />
      <input name="password" type="password" required placeholder="Password" className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2" />
      {err && <p className="text-rose-400 text-sm">{err}</p>}
      <button className="w-full bg-sky-500 text-[#04121c] font-bold py-2 rounded">Sign in</button>
    </form>
  );
}
