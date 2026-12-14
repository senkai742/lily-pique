import { customerDetails } from "@/lib/address-book";
import { customerContext } from "@/lib/customer";

export async function GET(request: Request) {
  try {
    const context = await customerContext();
    const { user, membership } = context;
    const details = new URL(request.url).searchParams.has("checkout")
      ? await customerDetails(context)
      : undefined;
    return Response.json(
      { details, signedIn: !!user, vip: membership?.status === "active" },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Unable to load membership. Please refresh before ordering." },
      { status: 503 },
    );
  }
}
