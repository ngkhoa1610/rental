import { healthResponse } from "@/server/http/health";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = () => healthResponse();
