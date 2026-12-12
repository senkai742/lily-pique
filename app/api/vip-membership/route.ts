export async function POST() {
  return Response.json({ error: "New membership registration is currently unavailable. Please contact us." }, { status: 410 });
}
