import { showConnection, startConnection } from "@/lib/connection-flow";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return showConnection(request);
}

export async function POST(request: Request) {
  return startConnection(request);
}
