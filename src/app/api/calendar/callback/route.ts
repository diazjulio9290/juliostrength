import { completeConnection } from "@/lib/connection-flow";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return completeConnection(request);
}
