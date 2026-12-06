import { prisma } from "@/lib/prisma";
import { getGuestPlayer, playerSelect, setGuestSession } from "@/lib/session";
import { ApiError, handleApiError, successResponse } from "@/lib/errors";

export async function GET() {
  try {
    return successResponse({ player: await getGuestPlayer() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (name.length < 1 || name.length > 24) throw new ApiError(400, "Use a name between 1 and 24 characters.");
    const existing = await getGuestPlayer();
    const player = existing
      ? await prisma.user.update({ where: { id: existing.id }, data: { name }, select: playerSelect })
      : await prisma.user.create({ data: { name }, select: playerSelect });
    await setGuestSession(player.id);
    return successResponse({ player });
  } catch (error) {
    return handleApiError(error);
  }
}
