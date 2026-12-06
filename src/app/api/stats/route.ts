import { prisma } from "@/lib/prisma";
import { getActivePlayerCount } from "@/lib/socket-server";
import { handleApiError, successResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [roomsPlayed, rounds] = await prisma.$transaction([
      prisma.room.count({ where: { firstPlayedAt: { not: null } } }),
      prisma.room.aggregate({ _sum: { completedRounds: true } }),
    ]);
    return successResponse({ roomsPlayed, roundsPlayed: rounds._sum.completedRounds ?? 0, activePlayers: getActivePlayerCount() });
  } catch (error) {
    return handleApiError(error);
  }
}
