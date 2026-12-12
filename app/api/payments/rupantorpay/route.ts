export async function POST() {
  return Response.json({ error: "Online payments are no longer available." }, { status: 410 });
}
