import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, ChevronDown, Crown, ListOrdered, Mail, Percent } from "lucide-react";
import { customerContext } from "@/lib/customer";
import { VIP_DISCOUNT_PERCENT, VIP_FEE, vipBenefits, vipDiscount } from "@/config/vip";
import { membershipPaymentSettings } from "@/lib/vip-manual-payment";
import JoinMembership from "./join";

export const metadata = { title: "VIP Bloom Club | LilyPique", description: "Join LilyPique VIP Bloom Club for lifetime savings and floral privileges." };

const icons = [Percent, ListOrdered, Mail, CalendarClock];
const example = 2000;
const money = (amount: number) => `৳${amount.toLocaleString("en-BD")}`;
const terms = [
  ["Payment and activation", `The one-time ${money(VIP_FEE)} bKash fee is non-refundable. After you submit the transaction ID, our team verifies the payment and activates your membership. Product orders are paid separately by cash on delivery.`],
  ["Using your membership", `Membership is personal and linked to your account and registered phone number. It cannot be transferred. Sign in to receive ${VIP_DISCOUNT_PERCENT}% off products. Delivery charges and the membership fee are excluded.`],
  ["Delivery and returns", "Order at least 4 days before your delivery or event. Priority processing does not guarantee a delivery time. Fresh flowers and custom handmade items cannot be returned."],
];

export default async function VipMembershipPage() {
  const { user, membership } = await customerContext();
  const active = membership?.status === "active";
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 text-text sm:px-8 sm:py-10">
      <section className="grid overflow-hidden rounded-3xl border border-primary/20 bg-white shadow-sm lg:grid-cols-2">
        <div className="relative isolate flex flex-col justify-center overflow-hidden bg-[#432c41] p-6 text-white sm:p-10 lg:justify-start lg:py-14">
          <Image src="/images/hero-floral.png" fill alt="" sizes="(min-width: 1024px) 540px, 100vw" className="-z-20 object-cover object-center" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#372134]/95 via-[#40253d]/85 to-[#40253d]/45" />
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#ffe5ba]">
            <Crown size={18} aria-hidden="true" /> LilyPique · Lifetime membership
          </p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl">VIP Bloom Club</h1>
          <p className="mt-4 max-w-sm text-lg leading-7">
            Save <strong>{VIP_DISCOUNT_PERCENT}% on every product</strong> and get priority on every order.
          </p>
          <p className="mt-6 border-t border-white/30 pt-4 text-sm leading-6">
            Save <strong>{money(vipDiscount(example, true))}</strong> on a {money(example)} bouquet, before delivery.
          </p>
        </div>
        <div className="flex min-w-0 flex-col justify-center">
          {active ? (
            <div className="flex flex-1 flex-col items-start justify-center bg-emerald-50/60 p-6 sm:p-10">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <BadgeCheck size={20} aria-hidden="true" /> Lifetime membership active
              </p>
              <h2 className="mt-4 break-words font-serif text-2xl">Welcome, {membership.full_name}</h2>
              <p className="mt-2 text-sm leading-6">Your discount applies automatically at checkout.</p>
              <p className="mt-1 text-sm text-text/75">Registered phone · {membership.phone}</p>
              <Link href="/products" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#684366] px-6 py-3 font-semibold text-white hover:bg-[#50314f]">
                Shop with my discount <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <JoinMembership signedIn={!!user} pending={!!membership} payment={user ? membershipPaymentSettings() : null} />
          )}
        </div>
      </section>

      <section className="my-10 sm:my-12">
        <h2 className="font-serif text-2xl sm:text-3xl">Member benefits</h2>
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {vipBenefits.map(({ title, text }, index) => {
            const Icon = icons[index];
            return (
              <li key={title} className="flex gap-3 lg:block">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#efdfed] text-[#70466d]">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="lg:mt-3">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-text/80">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="terms" className="scroll-mt-24 border-t border-primary/25 pt-7">
        <h2 className="font-serif text-2xl">Member terms</h2>
        <p className="my-3 text-sm font-medium">Please order at least 4 days before delivery.</p>
        {terms.map(([heading, body]) => (
          <details key={heading} className="group border-b border-primary/20">
            <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium">
              {heading}<ChevronDown size={18} className="group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="max-w-3xl pb-5 text-sm leading-6 text-text/80">{body}</p>
          </details>
        ))}
        <Link href="/delivery-returns" className="mt-5 inline-block text-sm underline underline-offset-4">Delivery charges &amp; return policy</Link>
      </section>
    </main>
  );
}
