"use client";
import LoadingButton from "@/app/components/LoadingButton";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

export default function AccountSignIn() {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || navigating) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    setError(""); setMessage("");
    if (signup && password !== data.get("confirm_password")) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const db = createClient();
      const result = signup
        ? await db.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } })
        : await db.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (signup && !result.data.session) setMessage("Check your inbox to confirm your email, then sign in with your password.");
      else { startTransition(() => { router.replace("/account"); router.refresh(); }); }
    } catch { setError(signup ? "Unable to create your account. Check your details or try signing in. You can reset your password if you already have an account." : "Unable to sign in. Check your email and password, and confirm your email if you recently registered."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-5 rounded-2xl border border-primary/20 bg-white p-6">
    <h2 className="font-serif text-2xl">{signup ? "Create your account" : "Welcome back"}</h2>
    <div><label htmlFor="account-email" className="mb-2 block text-sm font-medium">Email address</label><input id="account-email" name="email" type="email" autoComplete="email" required className="w-full rounded-xl border border-primary/20 p-3" /></div>
    <div><label htmlFor="account-password" className="mb-2 block text-sm font-medium">Password</label><input key={String(signup)} id="account-password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} maxLength={128} required className="w-full rounded-xl border border-primary/20 p-3" />{signup && <p className="mt-2 text-xs text-text/60">Use at least 8 characters.</p>}</div>
    {signup && <div><label htmlFor="confirm-password" className="mb-2 block text-sm font-medium">Confirm password</label><input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="w-full rounded-xl border border-primary/20 p-3" /></div>}
    {!signup && <Link href="/account/forgot-password" className="block text-sm text-primary underline">Forgot password?</Link>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {message && <p role="status" className="text-sm leading-7 text-text/70">{message}</p>}
    <LoadingButton loading={busy || navigating} loadingText={signup ? "Creating account…" : "Signing in…"} disabled={busy || navigating} className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50">{signup ? "Create account" : "Sign in"}</LoadingButton>
    <button type="button" disabled={busy || navigating} onClick={() => { setSignup(!signup); setError(""); setMessage(""); }} className="text-sm text-primary underline">{signup ? "Already have an account? Sign in" : "New to LilyPique? Create an account"}</button>
  </form>;
}
