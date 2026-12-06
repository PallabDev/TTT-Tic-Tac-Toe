import { requireGuestPlayer } from "@/lib/session";
import { getRoom } from "@/lib/rooms";
import { handleApiError, successResponse } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ roomId: string }> }) {
  try {
    const player = await requireGuestPlayer();
    const { roomId } = await context.params;
    return successResponse({ room: await getRoom(roomId, player.id) });
  } catch (error) {
    return handleApiError(error);
  }
}
