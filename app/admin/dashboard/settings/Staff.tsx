import { ShieldCheck, UserPlus, X } from "lucide-react";
import LoadingButton from "@/app/components/LoadingButton";
import { orderDatabase } from "@/lib/order-database";
import { manageStaff } from "./staff-actions";

const feedback: Record<string, string> = {
  created: "Admin created. They can sign in at /admin with their new credentials.",
  removed: "Admin access removed.",
  protected: "You can’t remove your own access or the owner.",
  taken: "That email is already registered. Use a new email for this admin.",
  invalid: "Enter a valid email and a password of at least 8 characters.",
  weak: "Choose a stronger password.",
  denied: "Only the owner can manage admins.",
  error: "Couldn’t update admin access. Check the admin migration and try again.",
  incomplete: "Account creation was incomplete. Check the new account in Supabase before retrying.",
};
const input = "mt-2 bg-white w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base";
const button = "rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white";
const panel = "relative rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6";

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
  return (
    <section id="staff" className={panel + " scroll-mt-20"}>
      <h2 className="flex items-center gap-2 text-xl font-semibold text-zinc-900">
        Admins
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600">{members.length}</span>
      </h2>
      <p className="mt-1 text-sm text-zinc-600 sm:pr-36">
        {owner
          ? "You control who can access the dashboard."
          : "Only the store owner can add or remove admins."}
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
            (["created", "removed"].includes(result)
              ? "bg-emerald-50 text-emerald-900"
              : "bg-amber-50 text-amber-900")
          }
        >
          {feedback[result]}
        </p>
      )}
      {owner && (
        <details className="group mt-4 sm:mt-0" open={["taken", "weak", "invalid"].includes(result ?? "")}>
          <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white hover:bg-zinc-800 focus-visible:outline-offset-4 sm:absolute sm:right-6 sm:top-6 [&::-webkit-details-marker]:hidden">
            <UserPlus size={17} className="group-open:hidden" />
            <span className="group-open:hidden">Add admin</span>
            <X size={17} className="hidden group-open:block" />
            <span className="hidden group-open:block">Cancel</span>
          </summary>
          <form action={manageStaff} className="mt-5 space-y-4 rounded-xl bg-zinc-50 p-4 text-sm">
            <input type="hidden" name="operation" value="create" />
            <label className="block">
              Admin email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="off"
                className={input}
              />
            </label>
            <label className="block">
              Password
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className={input}
              />
            </label>
            <p className="text-zinc-600">Use a new email address. Share the login details privately.</p>
            <LoadingButton className={button} loadingText="Creating…">
              Create admin
            </LoadingButton>
          </form>
        </details>
      )}
      <ul className="mt-5 divide-y divide-zinc-100 border-t border-zinc-100">
        {members.map((member) => (
          <li key={member.user_id} className="py-4 last:pb-0">
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 place-items-center rounded-full bg-purple-50 font-semibold uppercase text-purple-900"
              >
                {member.email[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-medium text-zinc-900">{member.email}</p>
                {member.user_id === userId && <p className="text-xs text-zinc-500">You</p>}
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                {member.is_owner ? (
                  <>
                    <ShieldCheck size={14} />
                    Owner
                  </>
                ) : (
                  "Admin"
                )}
              </span>
            </div>
            {owner && !member.is_owner && member.user_id !== userId && (
              <details className="mt-2 text-sm">
                <summary className="w-fit cursor-pointer text-red-700">Remove admin</summary>
                <form action={manageStaff} className="mt-3 space-y-3 rounded-xl bg-red-50 p-4">
                  <input type="hidden" name="operation" value="remove" />
                  <input type="hidden" name="id" value={member.user_id} />
                  <p>This revokes dashboard access and staff alerts. Their login account is kept.</p>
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
    </section>
  );
}
