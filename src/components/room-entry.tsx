"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight as ArrowRight, IconCheck as Check, IconAlertCircle as CircleAlert, IconLink as Link2, IconLoader2 as LoaderCircle, IconShieldCheck as ShieldCheck, IconUsers as Users } from "@tabler/icons-react";
import { api, type Room } from "@/lib/api";
import { useGuest } from "@/lib/guest-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export function RoomEntry({ inviteCode, onJoined, onEntering, defaultName = "", mode = "create" }: {
  inviteCode?: string;
  onJoined?: (room: Room) => void;
  onEntering?: () => void;
  defaultName?: string;
  mode?: "create" | "join";
}) {
  const router = useRouter();
  const { saveName, error: sessionError } = useGuest();
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState(inviteCode ?? "");
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<"name" | "code" | null>(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const action = inviteCode ? "join" : mode;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("Enter your name so your friend knows who they’re playing.");
      setInvalid("name");
      nameRef.current?.focus();
      return;
    }
    if (action === "join" && !/^\d{6}$/.test(code)) {
      setError("Enter all six digits from your friend’s room code.");
      setInvalid("code");
      codeRef.current?.focus();
      return;
    }
    onEntering?.();
    setBusy(true);
    setError("");
    setInvalid(null);
    try {
      await saveName(name.trim());
      const response = action === "create" ? await api.rooms.create() : await api.rooms.join(code);
      localStorage.setItem("ttt_room_id", response.data.room.roomId);
      if (onJoined) onJoined(response.data.room);
      else router.push(`/room/${response.data.room.roomId}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not enter the room. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode(value: string) {
    if (busy) return;
    setError("");
    setInvalid(null);
    router.replace(value === "join" ? "/lobby?mode=join" : "/lobby", { scroll: false });
  }

  const submitButton = <Button className="entry-submit" type="submit" disabled={busy}>
    {busy ? <><LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />{action === "create" ? "Creating…" : "Joining…"}</>
      : <>{inviteCode ? "Join game" : action === "create" ? "Create room" : "Join with code"}<ArrowRight aria-hidden="true" /></>}
  </Button>;

  return (
    <Card className="entry-card">
      <CardHeader>
        <div className="eyebrow text-primary mb-2 flex gap-2 items-center"><span className="status-dot" />{inviteCode ? "You’re invited" : "Let’s play"}</div>
        <CardTitle>{inviteCode ? <h1>Join room {inviteCode}</h1> : <h2>Your next match.</h2>}</CardTitle>
        <CardDescription className="leading-relaxed mt-1">{inviteCode ? "A friend saved you a seat. Make it yours." : "A friendly rivalry is just a name away."}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-6">
          <div>
            <Label htmlFor="player-name">Your name</Label>
            <Input ref={nameRef} id="player-name" name="name" autoComplete="nickname" className="entry-input"
              placeholder="e.g. Alex…" maxLength={24} value={name} disabled={busy} aria-invalid={invalid === "name"}
              aria-describedby={invalid === "name" ? "entry-error" : "name-hint"}
              onChange={(event) => { setName(event.target.value); if (invalid === "name") { setInvalid(null); setError(""); } }} />
            <p id="name-hint" className="text-xs text-muted-foreground mt-2">Just a display name. Your friend will see it.</p>
          </div>
          {inviteCode ? <>
            <div className="entry-rule"><Link2 aria-hidden="true" className="size-5 shrink-0 text-primary" /><span>Room <strong className="text-foreground font-mono">{inviteCode}</strong><br />One invite. One open seat.</span></div>
            {submitButton}
          </> : <Tabs value={mode} onValueChange={changeMode}>
            <TabsList aria-label="Choose how to play">
              <TabsTrigger value="create" disabled={busy}>Create room</TabsTrigger>
              <TabsTrigger value="join" disabled={busy}>Join a room</TabsTrigger>
            </TabsList>
            <TabsContent value="create" className="pt-4 grid gap-5">
              <div className="entry-rule"><Users aria-hidden="true" className="size-5 shrink-0 text-primary" /><span>You get X. Your friend gets O.<br />Send an invite and let the rivalry begin.</span></div>
              {submitButton}
            </TabsContent>
            <TabsContent value="join" className="pt-4 grid gap-5">
              <div>
                <Label htmlFor="room-code" className="mb-3">Room code</Label>
                <InputOTP ref={codeRef} id="room-code" name="roomCode" autoComplete="off" maxLength={6}
                  value={code} disabled={busy} aria-invalid={invalid === "code"}
                  aria-describedby={invalid === "code" ? "entry-error" : "code-hint"}
                  onChange={(value) => { setCode(value); if (invalid === "code" || error) { setInvalid(null); setError(""); } }}>
                  <InputOTPGroup>{Array.from({ length: 6 }, (_, index) => <InputOTPSlot key={index} index={index} />)}</InputOTPGroup>
                </InputOTP>
                <p id="code-hint" className="text-xs text-muted-foreground mt-3">Ask your friend for their six-digit code.</p>
              </div>
              {submitButton}
            </TabsContent>
          </Tabs>}
          {(error || sessionError) && <p id="entry-error" role="alert" aria-live="polite" className="inline-error"><CircleAlert aria-hidden="true" className="size-4 shrink-0 mt-0.5" /><span>{error || sessionError}</span></p>}
        </form>
      </CardContent>
      <div className="entry-bottom flex items-start gap-2"><ShieldCheck aria-hidden="true" className="size-4 shrink-0 mt-0.5 text-primary" /><p>Exactly 2 players per room. No account needed.<br /><Check aria-hidden="true" className="inline size-3 mr-1" />Your seat is remembered in this browser.</p></div>
    </Card>
  );
}
