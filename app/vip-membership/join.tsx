import Link from "next/link";

export default function JoinMembership({ pending }: { pending: boolean }) {
  return <div className="space-y-4"><h2 className="font-serif text-2xl">VIP Bloom Club</h2><p className="text-sm leading-7">{pending ? "For help with your existing membership registration, please contact us." : "New membership registration is currently unavailable."}</p><Link href="/contact" className="text-primary underline">Contact us</Link></div>;
}
