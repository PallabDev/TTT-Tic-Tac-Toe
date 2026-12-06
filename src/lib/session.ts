import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";
import { ApiError } from "./errors";

export const GUEST_COOKIE = "ttt_guest";
export const playerSelect = { id: true, name: true } as const;

function guestSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }
  return new TextEncoder().encode(process.env.JWT_SECRET);
}

export async function getGuestPlayer() {
  const token = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!token) return null;
  let playerId: string;
  try {
    const { payload } = await jwtVerify(token, guestSecret(), { algorithms: ["HS256"], audience: "ttt-guest" });
    if (!payload.sub) return null;
    playerId = payload.sub;
  } catch {
    return null;
  }
  return prisma.user.findUnique({ where: { id: playerId }, select: playerSelect });
}

export async function requireGuestPlayer() {
  const player = await getGuestPlayer();
  if (!player) throw new ApiError(401, "Enter your name before playing.");
  return player;
}

export async function setGuestSession(playerId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(playerId)
    .setAudience("ttt-guest")
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(guestSecret());
  (await cookies()).set(GUEST_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}
