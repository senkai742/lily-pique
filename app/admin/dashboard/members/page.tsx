import LoadingButton from "@/app/components/LoadingButton";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { activateMembership } from "./actions";

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ result?: string; focus?: string }> }) {
  const db = await createClient();
  const { data: admin } = await db.rpc("is_admin");
  if (!admin) redirect("/account");
  const { data: members, error } = await db.from("vip_memberships").select("id, full_name, phone, email, status, created_at, activated_at, payment_method, submitted_transaction_id, fee").order("created_at", { ascending: false });
  const { result,focus } = await searchParams;
  const messages: Record<string, string> = { activated: "Payment confirmed. Lifetime membership is active.", failed: "Unable to activate. Refresh and check the pending request and transaction ID.", invalid: "Confirm that you checked the payment and enter the matching transaction ID." };
  return <div className="p-6 md:p-8">
    <h1 className="mb-2 text-3xl font-bold">VIP Bloom Club</h1><p className="mb-8 text-sm text-zinc-500">Lifetime members and pending payments.</p>
    {result && messages[result] && <p role="status" className="mb-5 rounded-xl border bg-white p-4">{messages[result]}</p>}
    {error ? <p role="alert">Unable to load members. Check the VIP migration.</p> : <div className="space-y-4">{!members?.length && <p>No memberships yet.</p>}{members?.toSorted((a, b) => Number(b.id===focus)-Number(a.id===focus) || Number(a.status === "active") - Number(b.status === "active")).map(member => <section key={member.id} className={`rounded-xl border border-zinc-200 bg-white p-5 ${member.id===focus?"ring-2 ring-purple-500":""}`}><div className="flex flex-wrap justify-between gap-3"><h2 className="font-semibold">{member.full_name}</h2><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold capitalize text-primary">{member.status === "active" ? "Lifetime VIP" : "Payment pending"}</span></div><p className="mt-2 break-all text-sm text-zinc-600">{member.phone} · {member.email}</p><p className="mt-2 text-xs text-zinc-500">{member.payment_method === "bkash" ? "bKash" : "Nagad"} · Registered {new Date(member.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}</p><p className="mt-3 text-sm">Membership fee: ৳{Number(member.fee).toLocaleString("en-BD")} · Transaction ID: <strong className="select-all font-mono">{member.submitted_transaction_id || "Not submitted"}</strong></p>
      {member.status === "pending" && member.submitted_transaction_id && <form action={activateMembership} className="mt-4 space-y-3 rounded-xl bg-zinc-50 p-4">
        <input type="hidden" name="membership_id" value={member.id} />
        <label className="block text-sm">Confirm transaction ID<input name="transaction_id" required autoComplete="off" minLength={8} maxLength={30} className="mt-1 block w-full max-w-sm rounded-lg border p-2 font-mono uppercase" /></label>
        <label className="flex items-start gap-2 text-sm"><input name="payment_checked" type="checkbox" required className="mt-1" /><span>I checked my bKash account and confirmed this transaction received the full membership fee.</span></label>
        <LoadingButton loadingText="Activating membership…" className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white">Confirm payment &amp; activate membership</LoadingButton>
      </form>}
      {member.status === "pending" && !member.submitted_transaction_id && <p className="mt-3 text-sm text-zinc-500">Contact this customer to resolve their previous registration.</p>}
      </section>)}</div>}
  </div>;
}
