import { readProductPhoto } from "@/server/http/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; digest: string }> },
) {
  const { slug, digest } = await params;
  return readProductPhoto(request, slug, digest);
}
