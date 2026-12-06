import { requireGuestPlayer } from "@/lib/session";
import { joinRoom } from "@/lib/rooms";
import { handleApiError, successResponse } from "@/lib/errors";

export async function POST(_request: Request, context: { params: Promise<{ roomId: string }> }) {
  try {
    const player = await requireGuestPlayer();
    const { roomId } = await context.params;
    return successResponse({ room: await joinRoom(roomId, player.id) });
  } catch (error) {
    return handleApiError(error);
  }
}
