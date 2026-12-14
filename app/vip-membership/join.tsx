"use client";
import LoadingButton from "@/app/components/LoadingButton";
import { useState } from "react";
import Link from "next/link";
import { Clock3, MessageCircle } from "lucide-react";
import { siteConfig } from "@/config/site";
import { VIP_FEE } from "@/config/vip";

export default function JoinMembership({ pending, payment }: {
  pending: boolean; payment: { number: string; action: string } | null;
}) {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(pending);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/vip-membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ full_name: data.get("full_name"), phone: data.get("phone"), transaction_id: data.get("transaction_id"), terms_accepted: data.get("terms_accepted") === "on" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSubmitted(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to submit. Please try again."); }
    finally { setBusy(false); }
  }
  if (submitted) {
    const message = encodeURIComponent("Hi LilyPique! Could you check the status of my VIP Bloom Club request?");
    return (
      <div className="-m-6 rounded-2xl bg-[#fff8eb] p-6 text-center ring-1 ring-amber-300/70 sm:-m-8 sm:p-8">
        <div role="status">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-amber-100 text-amber-800">
            <Clock3 size={24} aria-hidden="true" />
          </div>
          <h2 className="font-serif text-2xl text-amber-950">Membership request pending</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-amber-950/80">
            We’ll activate your lifetime membership once we verify your bKash payment.
          </p>
        </div>
        <div className="mt-5 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <a
            href={`https://wa.me/${siteConfig.socials.whatsapp}?text=${message}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#087552] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#065c41] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
          >
            <MessageCircle size={18} aria-hidden="true" />
            Chat on WhatsApp
          </a>
          <Link href="/contact" className="text-sm font-medium text-amber-900 underline underline-offset-4">
            Other contact options
          </Link>
        </div>
      </div>
    );
  }
  if (!payment) return <p className="text-sm leading-7">Membership payment instructions are currently unavailable. <Link href="/contact" className="text-primary underline">Contact us</Link>.</p>;
  if (!open) return <button onClick={() => setOpen(true)} className="w-full rounded-full bg-primary px-5 py-3.5 font-semibold text-white">Join VIP Bloom Club — ৳{VIP_FEE.toLocaleString("en-BD")}</button>;
  return <div className="overflow-hidden rounded-2xl border border-pink-200">
    <div className="bg-[#e2136e] px-6 py-5 text-white"><p className="text-lg font-semibold">Pay with bKash</p><p className="mt-1 text-sm">LilyPique VIP Bloom Club</p><p className="mt-3 text-3xl font-bold">৳{VIP_FEE.toLocaleString("en-BD")}</p></div>
    <div className="space-y-5 p-5 sm:p-6">
      <div className="rounded-xl bg-pink-50 p-4"><p className="text-sm">bKash number</p><p className="mt-1 select-all break-all text-xl font-bold text-[#e2136e]">{payment.number}</p></div>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-6"><li>Open your bKash app and select <strong>{payment.action}</strong>.</li><li>Enter the number above and send exactly ৳{VIP_FEE.toLocaleString("en-BD")}.</li><li>Copy the transaction ID from your bKash receipt and submit it below.</li></ol>
      <p className="text-xs leading-6 text-text/65">This form submits your payment details to LilyPique for manual review. Never enter your bKash PIN or OTP here.</p>
      <form onSubmit={submit} className="space-y-4">
        <div><label htmlFor="vip-name" className="mb-1 block text-sm">Full name</label><input id="vip-name" name="full_name" autoComplete="name" required maxLength={120} className="w-full rounded-xl border p-3" /></div>
        <div><label htmlFor="vip-phone" className="mb-1 block text-sm">Membership phone number</label><input id="vip-phone" name="phone" type="tel" autoComplete="tel" required maxLength={25} className="w-full rounded-xl border p-3" /></div>
        <div><label htmlFor="vip-transaction" className="mb-1 block text-sm">bKash transaction ID</label><input id="vip-transaction" name="transaction_id" required minLength={8} maxLength={30} pattern="[A-Za-z0-9]{8,30}" autoCapitalize="characters" className="w-full rounded-xl border p-3 uppercase" /></div>
        <label className="flex items-start gap-3 text-xs leading-6"><input name="terms_accepted" type="checkbox" required className="mt-1" /><span>I accept the member terms, including the non-refundable ৳{VIP_FEE.toLocaleString("en-BD")} fee and personal lifetime membership.</span></label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <LoadingButton loading={busy} loadingText={"Submitting payment…"} disabled={busy} className="w-full rounded-full bg-[#e2136e] px-5 py-3 font-semibold text-white disabled:opacity-50">Submit payment for review</LoadingButton>
      </form>
    </div>
  </div>;
}
