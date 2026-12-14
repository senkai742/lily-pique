import { acceptStaffInvitation } from "@/app/admin/dashboard/settings/staff-actions";
import EmptyOrders from "./EmptyOrders";
import { Crown, Package, Flower2, KeyRound, LogOut } from "lucide-react";
import { customerDetails } from "@/lib/address-book";
import { VIP_DISCOUNT_PERCENT, VIP_FEE } from "@/config/vip";
import { money } from "@/lib/money";
import AddressBook from "./AddressBook";
import Reorder from "./Reorder";
import LoadingButton from "@/app/components/LoadingButton";
import Link from "next/link";
import { customerContext } from "@/lib/customer";
import AccountSignIn from "./sign-in";
import { signOut } from "./actions";

export const metadata = { title: "My Account | LilyPique" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{
    signin?: string;
    password?: string;
    notice?: string;
    page?: string;
    invite?: string;
  }>;
}) {
  const { signin, password, notice, page, invite } = await searchParams;
  const context = await customerContext();
  const { db, user, membership } = context;
  if (!user)
    return (
      <main className="mx-auto max-w-lg px-6 py-20">
        <h1 className="mb-3 font-serif text-4xl">Your LilyPique account</h1>
        <p className="mb-8 text-sm text-text/60">
          {invite === "1"
            ? "Sign in or create an account with the invited email, then verify it to review your admin invitation."
            : "Sign in or create an account to join VIP Bloom Club and view your orders."}
        </p>
        <AccountSignIn />
        {signin === "expired" && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            This email confirmation link is invalid or expired. Try signing in or request a password reset.
          </p>
        )}
      </main>
    );
  const active = membership?.status === "active";
  const current = Math.max(1, Math.min(100000, Number.parseInt(page ?? "1", 10) || 1));
  const [{ data: orders, error, count }, details, savings, invitation] = await Promise.all([
    db
      .from("orders")
      .select(
        "id, created_at, grand_total, status, payment_status, vip_discount, delivery_date, order_items(product_name,color,quantity)",
        { count: "exact" },
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range((current - 1) * 10, current * 10 - 1),
    customerDetails(context),
    active ? db.rpc("my_vip_savings") : null,
    db.rpc("my_admin_invite"),
  ]);
  const notices: Record<string, string> = {
    invite_failed: "This invitation is no longer available. Ask the owner for a new invitation.",
    profile: "Contact details updated.",
    address: "Address saved.",
    removed: "Address removed.",
    duplicate: "Choose a different address label.",
    invalid: "Please check your contact or address details.",
    error: "Couldn’t save your changes. Please try again.",
  };
  const steps = ["pending", "processing", "shipped", "delivered"];
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-14 shrink-0 place-items-center rounded-full bg-[#ebd9e8] font-serif text-2xl uppercase text-[#684366]"
          >
            {(details?.contact.first_name || user.email || "L").slice(0, 1)}
            {details?.contact.last_name.slice(0, 1)}
          </span>
          <div className="min-w-0">
            <h1 className="break-words font-serif text-3xl sm:text-4xl">
              {details?.contact.first_name ? `Welcome, ${details.contact.first_name}` : "My account"}
            </h1>
            <p className="mt-2 break-all text-sm text-text/75">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-white px-4 py-2 hover:border-primary"
            href="/account/reset-password"
          >
            <KeyRound size={15} />
            Change password
          </Link>
          <form action={signOut}>
            <LoadingButton loadingText="Signing out…">
              <span className="flex items-center gap-2">
                <LogOut size={15} />
                Sign out
              </span>
            </LoadingButton>
          </form>
        </div>
      </div>
      {invitation.data ? (
        <form
          action={acceptStaffInvitation}
          className="mb-6 rounded-2xl border border-primary/30 bg-white p-6"
        >
          <input type="hidden" name="id" value={invitation.data} />
          <h2 className="font-serif text-2xl">LilyPique admin invitation</h2>
          <p className="my-3 text-sm">
            The store owner invited you to manage orders, products, customers and VIP memberships.
          </p>
          <LoadingButton
            loadingText="Accepting…"
            className="rounded-full bg-[#684366] px-5 py-3 text-sm font-medium text-white"
          >
            Accept invitation
          </LoadingButton>
        </form>
      ) : (
        invite === "1" && (
          <p className="mb-4 text-sm">
            No pending invitation for this account. Check that you signed in with the invited email and
            verified it.
          </p>
        )
      )}
      {password === "updated" && <p role="status">Your password has been updated.</p>}
      {notice && Object.hasOwn(notices, notice) && (
        <p role="status" className="mb-5 rounded-xl bg-white p-4">
          {notices[notice]}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[21rem_1fr]">
        <aside className="grid min-w-0 gap-5">
          <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#432d40] to-[#815879] p-6 text-white shadow-sm">
            <Flower2
              aria-hidden="true"
              size={210}
              strokeWidth={0.6}
              className="absolute -right-16 -bottom-8 -z-10 rotate-12 text-white/10"
            />
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#ffe0b0]">
              <Crown size={18} /> VIP Bloom Club
            </div>
            {active ? (
              <>
                <h2 className="mt-6 break-words font-serif text-2xl">{membership.full_name}</h2>
                <p className="mt-1 text-sm">Lifetime member · {VIP_DISCOUNT_PERCENT}% off products</p>
                <p className="mt-1 text-xs">{membership.phone}</p>
                {savings?.data != null && (
                  <div className="mt-5 border-t border-white/25 pt-4">
                    <strong className="text-2xl">{money(Number(savings.data))}</strong>
                    <p className="text-sm">Saved on delivered orders</p>
                  </div>
                )}
              </>
            ) : (
              <h2 className="mt-5 font-serif text-xl">
                {membership
                  ? "Payment under review"
                  : `Save ${VIP_DISCOUNT_PERCENT}% on every product for a one-time ${money(VIP_FEE)} fee.`}
              </h2>
            )}
            <Link href="/vip-membership" className="mt-5 inline-block text-sm underline underline-offset-4">
              {active ? "View benefits" : membership ? "Check membership status" : "Explore membership"}
            </Link>
          </section>
          {details && <AddressBook details={details} />}
        </aside>
        <section className="min-w-0">
          <h2 className="mb-4 flex items-center gap-2 font-serif text-2xl">
            <Package size={22} /> My orders {count ? `(${count})` : ""}
          </h2>
          {error ? (
            <p role="alert">Unable to load orders. Please refresh.</p>
          ) : !orders?.length ? (
            current > 1 ? (
              <Link className="underline" href="/account">
                View recent orders
              </Link>
            ) : (
              <EmptyOrders active={active} />
            )
          ) : (
            orders.map((order) => {
              const stage = steps.indexOf(order.status.toLowerCase());
              return (
                <article key={order.id} className="mb-4 rounded-2xl border border-primary/15 bg-white p-5">
                  <div className="flex flex-wrap justify-between gap-2 font-semibold">
                    <Link className="underline underline-offset-4" href={`/track-order?id=${order.id}`}>
                      #{order.id.slice(0, 8).toUpperCase()}
                    </Link>
                    <span>{money(Number(order.grand_total))}</span>
                  </div>
                  <p className="mt-2 text-sm text-text/75">
                    Placed{" "}
                    {new Date(order.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })} ·
                    Payment {order.payment_status}
                  </p>
                  {stage < 0 ? (
                    <p className="my-4 capitalize text-red-700">{order.status}</p>
                  ) : (
                    <ol className="my-5 grid grid-cols-4 gap-1 text-[10px] capitalize sm:text-xs">
                      {steps.map((step, i) => (
                        <li
                          key={step}
                          aria-current={stage === i ? "step" : undefined}
                          className={`border-t-4 pt-2 ${i <= stage ? "border-emerald-600 font-semibold text-emerald-800" : "border-zinc-200 text-zinc-500"}`}
                        >
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}
                  {order.order_items.map((item, i) => (
                    <p key={i} className="text-sm">
                      {item.quantity} × {item.product_name} {item.color && `· ${item.color}`}
                    </p>
                  ))}
                  {order.vip_discount > 0 && (
                    <p className="mt-2 text-sm text-emerald-800">
                      VIP discount · {money(Number(order.vip_discount))}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 pt-4 text-sm">
                    <span>
                      {order.delivery_date && stage >= 0 ? `Delivery · ${order.delivery_date}` : ""}
                    </span>
                    <Reorder id={order.id} />
                  </div>
                </article>
              );
            })
          )}
          <nav className="flex justify-between text-sm underline">
            {current > 1 && <Link href={`/account?page=${current - 1}`}>Newer orders</Link>}
            {(count ?? 0) > current * 10 && <Link href={`/account?page=${current + 1}`}>Older orders</Link>}
          </nav>
        </section>
      </div>
    </main>
  );
}
