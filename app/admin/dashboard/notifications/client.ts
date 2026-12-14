export async function notificationAction(
  action: string,
  subscription?: PushSubscription | null,
  id?: string,
) {
  const result = await fetch("/api/admin/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, subscription, id }),
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error);
  return data;
}
