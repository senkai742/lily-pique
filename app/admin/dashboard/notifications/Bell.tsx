"use client";
import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function useUnreadCount() {
  const [count, setCount] = useState(0);
  const path = usePathname(),
    router = useRouter();
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/admin/notifications", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (active) setCount(data.count);
        }
      } catch {}
    }
    function pushed(e: MessageEvent) {
      if (e.data !== "admin-inbox") return;
      void refresh();
      if (path === "/admin/dashboard/notifications") router.refresh();
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("inbox-read", refresh);
    navigator.serviceWorker?.addEventListener("message", pushed);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("inbox-read", refresh);
      navigator.serviceWorker?.removeEventListener("message", pushed);
    };
  }, [path, router]);
  return count;
}
export default function InboxBell({ count }: { count: number }) {
  return (
    <Link
      aria-label={`Notifications, ${count} unread`}
      href="/admin/dashboard/notifications"
      className="relative grid size-11 place-items-center rounded-full hover:bg-zinc-100"
    >
      <Bell size={21} />
      {count > 0 && (
        <span className="absolute right-0 top-0 rounded-full bg-rose-700 px-1.5 text-xs font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
