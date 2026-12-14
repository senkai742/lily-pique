import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import ResetPasswordForm from "./form";

export default async function ResetPasswordPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  return <main className="mx-auto max-w-lg px-6 py-20"><h1 className="mb-6 font-serif text-4xl">Reset your password</h1>{user ? <ResetPasswordForm /> : <p className="text-sm leading-7">Your reset link is invalid or expired. <Link href="/account/forgot-password" className="text-primary underline">Request a new reset email</Link>.</p>}</main>;
}
