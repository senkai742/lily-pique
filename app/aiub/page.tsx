import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Flower2, GraduationCap, MapPin } from "lucide-react";

const title = "AIUBian Offer · 10% off for AIUB students | LilyPique";
const description =
  "AIUB students get 10% off, custom bouquets from ৳300 and free pickup at AIUB. Order at least 4 days before your event.";

export const metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "LilyPique", type: "website" },
};

const conditions = [
  ["Eligibility", "This offer is exclusively for students of American International University-Bangladesh (AIUB)."],
  ["Verification", "Select AIUBian Offer at checkout and upload a full photo of your AIUB student ID for this order. No account needed."],
  ["VIP members", "Keep your 15% VIP discount and get free AIUB pickup after verification. Discounts don’t stack."],
  ["Custom bouquet minimum", "Custom bouquets start at ৳300. Share your price range so we can design within it."],
  ["Pickup location", "Bring your original AIUB ID for free pickup at AIUB. Standard delivery policies apply elsewhere."],
  ["Advance notice", "Place your order at least 4 days before your event."],
];

export default function AiubPage() {
  return (
    <main className="text-text">
      <section className="overflow-hidden bg-[linear-gradient(115deg,#fffaf5,#f5e9ec_65%,#ebdce7)]">
        <div className="mx-auto grid max-w-6xl items-center gap-9 px-5 py-10 sm:px-10 md:grid-cols-[1.15fr_1fr] md:gap-12 md:py-16 lg:gap-20">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#77476a]">
              <GraduationCap size={21} aria-hidden /> AIUBian Offer
            </p>
            <h1 className="mt-5 font-serif text-[clamp(2.6rem,6vw,5rem)] leading-[1.08] tracking-tight">
              10% off <br />
              <em className="text-[#814f73]">for AIUBians</em>
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 sm:text-lg">
              Save on your bouquet, whether you’re celebrating a graduation or surprising a friend after class.
            </p>
            <ul className="my-7 space-y-5">
              <li className="flex gap-3">
                <Flower2 className="mt-1 shrink-0 text-[#895a79]" size={22} aria-hidden />
                <div>
                  <h2 className="font-semibold">A bouquet within your budget</h2>
                  <p className="mt-1 text-sm leading-6 text-text/80">Tell us your price range and we’ll create a custom bouquet for you.</p>
                </div>
              </li>
              <li className="flex gap-3">
                <MapPin className="mt-0.5 shrink-0 text-[#895a79]" size={22} aria-hidden />
                <h2 className="font-semibold">Free pickup at AIUB</h2>
              </li>
            </ul>
            <Link href="/products" className="inline-flex min-h-12 items-center gap-4 rounded-full bg-text px-6 text-sm font-medium text-white transition-colors hover:bg-[#70416b]">
              Explore bouquets <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <div className="relative mx-auto aspect-[3/2] w-full max-w-md rounded-t-[45%_40%] rounded-b-2xl border border-[#bd9773] p-2 md:aspect-[4/5] md:rounded-t-[50%_40%]">
            <div className="relative h-full overflow-hidden rounded-[inherit]">
              <Image src="/images/hero-floral.png" alt="A bouquet of pink and lavender roses tied with a satin ribbon" fill priority sizes="(max-width: 768px) 94vw, 448px" className="object-cover object-[50%_68%]" />
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:px-10 md:grid-cols-[1fr_2fr] md:gap-14 md:py-16">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#77476a]">Offer conditions</p>
          <h2 className="font-serif text-3xl sm:text-4xl">Before you order</h2>
        </div>
        <dl className="divide-y divide-text/15 border-y border-text/15">
          {conditions.map(([label, text]) => (
            <div key={label} className="grid gap-1 py-5 sm:grid-cols-[11rem_1fr] sm:gap-5">
              <dt className="font-semibold">{label}</dt>
              <dd className="leading-6 text-text/85">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
