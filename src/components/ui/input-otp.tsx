"use client";

import * as React from "react";
import { OTPInput, OTPInputContext } from "input-otp";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// Adapted from Kobra's Input OTP: native input semantics with spring-driven digits.
function InputOTP({ className, containerClassName, ...props }: React.ComponentProps<typeof OTPInput>) {
  return <OTPInput data-slot="input-otp" spellCheck={false} inputMode="numeric"
    pattern="^[0-9]+$" pasteTransformer={(text) => text.replace(/\D/g, "")}
    containerClassName={cn("otp-container", containerClassName)}
    className={cn("disabled:cursor-not-allowed", className)} {...props} />;
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="input-otp-group" className={cn("otp-group", className)} {...props} />;
}

function InputOTPSlot({ index, className, ...props }: React.ComponentProps<"div"> & { index: number }) {
  const context = React.useContext(OTPInputContext);
  const { char, isActive } = context?.slots[index] ?? {};
  const reduceMotion = useReducedMotion();
  return (
    <div data-slot="input-otp-slot" data-index={index} data-active={isActive}
      className={cn("otp-slot", className)} {...props}>
      <span aria-hidden="true" className={char ? "opacity-0" : "opacity-35"}>0</span>
      <AnimatePresence initial={false}>
        {char && <motion.span key={char} className="otp-digit" aria-hidden="true"
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", duration: 0.25, bounce: 0.15 }}>
          {char}
        </motion.span>}
      </AnimatePresence>
    </div>
  );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
