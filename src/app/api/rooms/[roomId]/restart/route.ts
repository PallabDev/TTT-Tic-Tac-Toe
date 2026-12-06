import { requireGuestPlayer } from "@/lib/session";
import { restartRoom } from "@/lib/rooms";
import { handleApiError, successResponse } from "@/lib/errors";

export async function POST(request: Request, context: { params: Promise<{ roomId: string }> }) {
  try {
    const player = await requireGuestPlayer();
    const { roomId } = await context.params;
    const body = await request.json();
    return successResponse({ room: await restartRoom(roomId, player.id, body?.version) });
  } catch (error) {
    return handleApiError(error);
  }
}
