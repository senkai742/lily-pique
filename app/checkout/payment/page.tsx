import Link from "next/link";

export default function PaymentPage() {
  return <main className="mx-auto max-w-xl px-6 py-20 text-center"><h1 className="text-3xl font-serif">Cash on Delivery</h1><p className="my-6">Online payments are no longer available. For help with a previous payment, please contact us.</p><Link href="/checkout" className="text-primary underline">Back to checkout</Link></main>;
}
