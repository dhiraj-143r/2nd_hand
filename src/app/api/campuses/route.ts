/**
 * GET /api/campuses — public list of active campuses for the signup picker.
 * Minimal fields only (id, name, slug); no auth required.
 */
import { handleRouteError, ok } from "@/lib/api";
import { listActiveCampuses } from "@/lib/campus";

export async function GET() {
  try {
    const campuses = await listActiveCampuses();
    return ok({ campuses });
  } catch (err) {
    return handleRouteError(err);
  }
}
