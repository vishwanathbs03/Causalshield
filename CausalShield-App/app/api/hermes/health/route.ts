import { hermesHealth, verifyGeminiProviderRecovery } from "@/lib/hermes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await hermesHealth());
}

export async function POST() {
  const result = await verifyGeminiProviderRecovery();
  return Response.json(result, { status: result.recovered ? 200 : 409 });
}
