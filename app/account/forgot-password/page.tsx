"use client";
import LoadingButton from "@/app/components/LoadingButton";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setBusy(true); setError("");
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?type=recovery` });
      if (error) throw error;
      setSent(true);
    } catch { setError("Unable to send a reset email right now. Please wait and try again."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-lg px-6 py-20"><h1 className="mb-3 font-serif text-4xl">Forgot password?</h1><p className="mb-6 text-sm leading-7 text-text/65">Enter your account email and we’ll send you a password reset link. You can also use this to set a password if you previously used email sign-in links.</p>
    {sent ? <p role="status" className="rounded-xl bg-primary/5 p-5 text-sm leading-7">If an account exists for that email, you’ll receive a reset link. Check your inbox and spam folder.</p> : <form onSubmit={submit} className="space-y-5 rounded-2xl border border-primary/20 bg-white p-6"><div><label htmlFor="reset-email" className="mb-2 block text-sm">Email address</label><input id="reset-email" name="email" type="email" autoComplete="email" required className="w-full rounded-xl border p-3" /></div>{error && <p role="alert" className="text-sm text-red-600">{error}</p>}<LoadingButton loading={busy} loadingText={"Sending reset link…"} disabled={busy} className="w-full rounded-full bg-primary px-5 py-3 font-semibold text-white disabled:opacity-50">Send reset link</LoadingButton></form>}
    <Link href="/account" className="mt-6 inline-block text-sm text-primary underline">Back to sign in</Link></main>;
}
