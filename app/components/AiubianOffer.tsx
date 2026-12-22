import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function AiubianOffer() {
  return (
    <Link
      href="/aiub"
      className="group relative block overflow-hidden border-t border-gold/30 bg-[#f3e5eb] text-text transition-colors hover:bg-[#efdee7] focus-visible:outline-offset-[-4px]"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-6 sm:gap-6 sm:px-8">
        <div className="relative hidden size-20 shrink-0 overflow-hidden rounded-t-full rounded-b-lg sm:block">
          <Image src="/images/hero-floral.png" alt="" fill sizes="80px" className="object-cover object-[50%_62%]" />
        </div>
        <div className="flex flex-1 flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#77476a]">AIUBian Offer · AIUB students only</p>
            <p className="font-serif text-xl leading-snug sm:text-2xl">10% off bouquets &amp; free pickup at AIUB</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[#70416b]">
            View AIUBian benefits <ArrowRight size={17} aria-hidden className="transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}
