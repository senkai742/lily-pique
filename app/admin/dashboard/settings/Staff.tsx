import { Users, ShieldCheck, UserPlus, Mail } from "lucide-react";
import LoadingButton from "@/app/components/LoadingButton";
import { orderDatabase } from "@/lib/order-database";
import { manageStaff } from "./staff-actions";

const feedback: Record<string, string> = {
  invited: "Invitation sent. It expires in seven days.",
  removed: "Admin access removed. The customer account is still active.",
  promoted: "Admin access granted. They can now sign in at /admin.",
  cancelled: "Invitation cancelled.",
  protected: "You can’t remove the owner or your own access.",
  already: "This account is already an admin.",
  unverified: "No verified account matches that email. Send an invitation instead.",
  invalid: "Check the email address and try again.",
  denied: "Only the store owner can manage admins.",
  gone: "This invitation is no longer pending.",
  error: "Unable to update admin access. Refresh and try again.",
  no_key: "Set RESEND_API_KEY in Vercel and redeploy to send invitations.",
  mail_failed: "The email could not be sent. The invitation was cancelled.",
  check_invite: "Delivery failed. Check pending invitations and cancel any unwanted invitation.",
};
const input = "mt-2 w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base";
const button = "rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white";
const panel = "rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6";

export default async function Staff({ userId, result }: { userId: string; result?: string }) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
    return <p>Set the Supabase service role key to manage staff.</p>;
  const db = orderDatabase();
  const { data: staff, error } = await db
    .from("admin_users")
    .select("user_id,is_owner")
    .order("is_owner", { ascending: false });
  if (error || !staff)
    return <p className={panel}>Admin management unavailable. Check the admin management migration.</p>;
  const owner = staff.some((row) => row.user_id === userId && row.is_owner);
  const members = await Promise.all(
    staff.map(async (row) => {
      const { data } = await db.auth.admin.getUserById(row.user_id);
      return { ...row, email: data.user?.email ?? row.user_id };
    }),
  );
  const pending = owner
    ? await db
        .from("admin_invites")
        .select("id,email,expires_at")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at")
    : null;
  return (
    <section id="staff" className={panel + " scroll-mt-20"}>
      <h2 className="flex items-center gap-2 font-semibold">
        <Users size={20} /> Admin management
      </h2>
      <p className="mt-2 text-sm text-zinc-600">
        {owner
          ? "Admins can manage orders, customers, products and VIP memberships. Only you can change staff access."
          : "Only the store owner can invite or remove admins."}
      </p>
      {!staff.some((row) => row.is_owner) && (
        <p role="alert" className="my-3 text-sm text-amber-800">
          No owner selected. Follow the owner setup in the README.
        </p>
      )}
      {result && Object.hasOwn(feedback, result) && (
        <p
          role="status"
          className={
            "mt-4 rounded-xl p-3 text-sm " +
            (["invited", "removed", "promoted", "cancelled"].includes(result)
              ? "bg-emerald-50 text-emerald-900"
              : "bg-amber-50 text-amber-900")
          }
        >
          {feedback[result]}
        </p>
      )}
      {owner && (
        <div className="my-5 grid gap-3">
          {(["invite", "promote"] as const).map((mode) => (
            <details key={mode} className="rounded-xl border border-zinc-200 p-4">
              <summary className="cursor-pointer text-sm font-semibold">
                <span className="inline-flex items-center gap-2 align-middle">
                  {mode === "invite" ? (
                    <>
                      <Mail size={17} />
                      Invite admin
                    </>
                  ) : (
                    <>
                      <UserPlus size={17} />
                      Promote existing user
                    </>
                  )}
                </span>
              </summary>
              <form action={manageStaff} className="mt-4 space-y-4 text-sm">
                <input type="hidden" name="operation" value={mode} />
                <label className="block">
                  Email address
                  <input
                    name="email"
                    type="email"
                    autoComplete="off"
                    placeholder="staff@example.com"
                    className={input}
                    required
                    maxLength={254}
                  />
                </label>
                {mode === "invite" ? (
                  <p>They must verify this email and accept in My Account within seven days.</p>
                ) : (
                  <label className="flex items-start gap-2">
                    <input required type="checkbox" className="mt-1" />I checked this email and want to grant
                    this verified user admin access immediately.
                  </label>
                )}
                <LoadingButton
                  className={button}
                  loadingText={mode === "invite" ? "Sending…" : "Granting access…"}
                >
                  {mode === "invite" ? "Send invitation" : "Grant admin access"}
                </LoadingButton>
              </form>
            </details>
          ))}
        </div>
      )}
      <h3 className="mt-5 text-sm font-semibold">Current admins · {members.length}</h3>
      <ul className="divide-y divide-zinc-100">
        {members.map((member) => (
          <li key={member.user_id} className="py-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600">
              {member.is_owner ? (
                <span className="inline-flex items-center gap-1 text-purple-800">
                  <ShieldCheck size={16} />
                  Owner · Super admin
                </span>
              ) : (
                "Admin"
              )}
              {member.user_id === userId && (
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">You</span>
              )}
            </div>
            <p className="mt-1 break-all text-sm font-medium">{member.email}</p>
            {owner && !member.is_owner && member.user_id !== userId && (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-red-700">Remove admin</summary>
                <form action={manageStaff} className="mt-3 space-y-3 rounded-xl bg-red-50 p-4">
                  <input type="hidden" name="operation" value="remove" />
                  <input type="hidden" name="id" value={member.user_id} />
                  <p>
                    This revokes dashboard access and staff alerts. Their customer account and orders are
                    kept.
                  </p>
                  <LoadingButton
                    className="rounded-lg bg-red-700 px-4 py-2 text-white"
                    loadingText="Removing…"
                  >
                    Confirm removal
                  </LoadingButton>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
      {pending?.error && <p role="alert">Couldn’t load invitations.</p>}
      {!!pending?.data?.length && (
        <>
          <h3 className="mt-4 font-semibold">Pending invitations</h3>
          {pending.data.map((invite) => (
            <form key={invite.id} action={manageStaff} className="mt-3 rounded-xl bg-zinc-50 p-4 text-sm">
              <input type="hidden" name="id" value={invite.id} />
              <input type="hidden" name="operation" value="cancel" />
              <p className="break-all">{invite.email}</p>
              <p className="my-1 text-zinc-600">
                Expires {new Date(invite.expires_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}
              </p>
              <LoadingButton className="text-red-700 underline" loadingText="Cancelling…">
                Cancel invitation
              </LoadingButton>
            </form>
          ))}
        </>
      )}
    </section>
  );
}
