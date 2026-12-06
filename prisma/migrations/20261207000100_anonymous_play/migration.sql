-- Keep existing accounts and rooms while enabling name-only guest sessions.
ALTER TABLE "users" ADD COLUMN "name" TEXT NOT NULL DEFAULT 'Player';
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL;

ALTER TABLE "rooms" ADD COLUMN "firstPlayedAt" TIMESTAMP(3);
ALTER TABLE "rooms" ADD COLUMN "completedRounds" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "rooms" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
UPDATE "rooms" SET "firstPlayedAt" = "createdAt" WHERE "status" IN ('playing', 'finished');
UPDATE "rooms" SET "completedRounds" = 1 WHERE "status" = 'finished';

-- Only two possible seats, even when multiple requests join concurrently.
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_symbol_check" CHECK ("symbol" IN ('X', 'O'));
CREATE UNIQUE INDEX "room_players_roomId_symbol_key" ON "room_players"("roomId", "symbol");
