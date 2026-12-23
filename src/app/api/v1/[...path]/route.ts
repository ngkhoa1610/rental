import { after } from "next/server";
import { handleRentalRequest } from "@/server/http/handler";
import { sendDueNotifications } from "@/server/notifications/outbox";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const response = await handleRentalRequest(request, (await params).path);
  // Emails go out after the reply, so a slow email service never delays a request.
  if (request.method !== "GET" && response.ok)
    after(() => sendDueNotifications());
  return response;
}
export { handle as GET, handle as POST, handle as PATCH };
