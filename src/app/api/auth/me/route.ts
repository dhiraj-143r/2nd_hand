import { handleRouteError, ok, unauthorized } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    return ok({ user });
  } catch (err) {
    return handleRouteError(err);
  }
}
