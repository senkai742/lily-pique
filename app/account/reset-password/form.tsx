"use client";
import LoadingButton from "@/app/components/LoadingButton";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || navigating) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    setError("");
    if (password !== data.get("confirm_password")) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      startTransition(() => { router.replace("/account?password=updated"); router.refresh(); });
    } catch { setError("Unable to update your password. Use a different password of at least 8 characters, or request a new reset link."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-5 rounded-2xl border border-primary/20 bg-white p-6">
    <p className="text-sm text-text/65">Choose a new password with at least 8 characters.</p>
    <div><label htmlFor="new-password" className="mb-2 block text-sm">New password</label><input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="w-full rounded-xl border p-3" /></div>
    <div><label htmlFor="repeat-password" className="mb-2 block text-sm">Confirm new password</label><input id="repeat-password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="w-full rounded-xl border p-3" /></div>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <LoadingButton loading={busy || navigating} loadingText={"Saving password…"} disabled={busy || navigating} className="w-full rounded-full bg-primary px-5 py-3 font-semibold text-white disabled:opacity-50">Save new password</LoadingButton>
  </form>;
}
