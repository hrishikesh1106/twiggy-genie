import { withUser } from "@/lib/http";
import { previewOrder } from "@/lib/commerce";

export async function POST(req: Request) {
  return withUser(req, previewOrder);
}
