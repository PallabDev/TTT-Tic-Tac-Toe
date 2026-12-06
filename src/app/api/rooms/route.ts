import { requireGuestPlayer } from "@/lib/session";
import { createRoom } from "@/lib/rooms";
import { handleApiError, successResponse } from "@/lib/errors";

export async function POST() {
  try {
    const player = await requireGuestPlayer();
    return successResponse({ room: await createRoom(player.id) }, "Room created", 201);
  } catch (error) {
    return handleApiError(error);
  }
}
