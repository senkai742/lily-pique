import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import Inbox from "./Inbox";

export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; page?: string }>;
}) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !(await db.rpc("is_admin")).data) redirect("/admin");
  const { open, page } = await searchParams;
  const current = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const { data, error, count } = await db
    .from("admin_notifications")
    .select("id,kind,resource_id,created_at,read_at", { count: "exact" })
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .range((current - 1) * 30, current * 30 - 1);
  return (
    <div className="mx-auto max-w-3xl p-5 md:p-8">
      <h1 className="text-3xl font-bold">Notifications</h1>
      <Link className="my-4 inline-block text-sm underline" href="/admin/dashboard/settings?section=notifications">
        Manage device alerts
      </Link>
      {error ? (
        <p role="alert">Unable to load alerts. Check the notifications migration.</p>
      ) : (
        <Inbox items={data ?? []} open={open} />
      )}
      <nav className="mt-5 flex justify-between underline">
        {current > 1 && <Link href={`?page=${current - 1}`}>Newer</Link>}
        {(count ?? 0) > current * 30 && <Link href={`?page=${current + 1}`}>Older</Link>}
      </nav>
    </div>
  );
}
