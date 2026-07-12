/**
 * POST /api/auth/select-campus — assign a campus to the current user.
 *
 * Used after Google sign-in when the user has no campus assigned.
 * The campus must exist and be active. Updates both campusId and university.
 */
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody } from "@/lib/api";

const selectCampusSchema = z.object({
  campusId: z.string().trim().min(1, "Select your campus"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const parsed = await parseBody(req, selectCampusSchema);
    if (parsed.error) return parsed.error;

    const campus = await db.campus.findFirst({
      where: { id: parsed.data.campusId, active: true },
      select: { id: true, name: true },
    });
    if (!campus) {
      return badRequest("That campus is not available. Please pick another.", {
        campusId: "Select a valid campus",
      });
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        campusId: campus.id,
        university: campus.name,
      },
    });

    return ok({ campusId: campus.id, campusName: campus.name });
  } catch (err) {
    return handleRouteError(err);
  }
}
