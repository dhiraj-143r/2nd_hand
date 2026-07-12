"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ApiEnvelope {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string; fields?: Record<string, string> };
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

/** "2100…40@svyasa-sas.edu.in" style masking for on-screen display. */
function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at);
  if (local.length <= 4) return `${local[0]}…${domain}`;
  return `${local.slice(0, 2)}…${local.slice(-2)}${domain}`;
}

// ---- OTP input (6 boxes, auto-advance, paste, auto-submit) ----

function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete: (v: string) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const commit = useCallback(
    (next: string) => {
      onChange(next);
      if (next.length === OTP_LENGTH) onComplete(next);
    },
    [onChange, onComplete]
  );

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return;
    const next = (value.slice(0, index) + digits).slice(0, OTP_LENGTH);
    commit(next);
    const focusIndex = Math.min(next.length, OTP_LENGTH - 1);
    refs.current[focusIndex]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value.length > 0) {
        const trimmed = value.slice(0, -1);
        onChange(trimmed);
        refs.current[trimmed.length]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!digits) return;
    commit(digits);
    refs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus();
  }

  return (
    <div
      className="flex justify-center gap-2"
      role="group"
      aria-label="6-digit verification code"
    >
      {Array.from({ length: OTP_LENGTH }, (_, i) => (
        <Input
          key={i}
          ref={(el: HTMLInputElement | null) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={OTP_LENGTH}
          value={value[i] ?? ""}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          disabled={disabled}
          aria-invalid={invalid}
          aria-label={`Digit ${i + 1}`}
          className="h-11 w-10 px-0 text-center text-lg font-semibold"
        />
      ))}
    </div>
  );
}

// ---- OTP step ----

function OtpStep({
  email,
  onVerified,
}: {
  email: string;
  onVerified: () => void;
}) {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submitOtp = useCallback(
    async (code: string) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setVerifying(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/verify-campus-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ otp: code }),
        });
        const body = (await res.json()) as ApiEnvelope;
        if (body.success) {
          setVerified(true);
          setTimeout(() => onVerified(), 500);
          return;
        }
        setOtp("");
        setError(body.error?.message ?? "Verification failed. Try again.");
      } catch {
        setError("Network error. Please try again.");
      } finally {
        setVerifying(false);
        inFlight.current = false;
      }
    },
    [onVerified]
  );

  async function handleResend() {
    setResending(true);
    setResendNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/auth/verify-campus-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await res.json()) as ApiEnvelope;
      if (body.success) {
        setResendNotice("A new code is on its way.");
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setOtp("");
      } else {
        setResendNotice(body.error?.message ?? "Could not resend. Try again shortly.");
      }
    } catch {
      setResendNotice("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-sm text-muted-foreground">
        We sent a 6-digit code to{" "}
        <span className="font-medium text-foreground">{maskEmail(email)}</span>
      </p>

      <OtpInput
        value={otp}
        onChange={setOtp}
        onComplete={submitOtp}
        disabled={verifying || verified}
        invalid={!!error}
      />

      <div aria-live="polite">
        {verifying && (
          <p className="text-center text-sm text-muted-foreground">Verifying…</p>
        )}
        {verified && (
          <p className="text-center text-sm text-green-700 dark:text-green-400">
            Verified! Loading sell form…
          </p>
        )}
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
      </div>

      <div className="flex flex-col items-center gap-1 text-sm">
        {cooldown > 0 ? (
          <p className="text-muted-foreground">
            You can request a new code in {cooldown}s
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResend}
            disabled={resending || verifying}
          >
            {resending ? "Sending…" : "Resend code"}
          </Button>
        )}
        {resendNotice && (
          <p className="text-xs text-muted-foreground">{resendNotice}</p>
        )}
      </div>
    </div>
  );
}

// ---- Main component ----

export function CampusVerification({
  campusName,
  emailDomains,
}: {
  campusName: string;
  emailDomains: string[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [otpEmail, setOtpEmail] = useState<string | null>(null);

  const domainHint = emailDomains.length > 0
    ? emailDomains.map((d) => `@${d}`).join(" or ")
    : "";

  async function handleSendCode(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setEmailError(null);

    try {
      const res = await fetch("/api/auth/verify-campus-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const body = (await res.json()) as ApiEnvelope;
      if (body.success) {
        setOtpEmail(email.trim().toLowerCase());
        return;
      }
      setEmailError(
        body.error?.fields?.email ?? body.error?.message ?? "Could not send code."
      );
    } catch {
      setEmailError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function handleVerified() {
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 md:px-6">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-primary/10">
            <ShieldCheck aria-hidden className="size-7 text-primary" />
          </div>
          <CardTitle className="text-xl">Verify your college email to sell</CardTitle>
          <CardDescription>
            To keep {campusName} marketplace safe, sellers must verify their
            college identity. This is a one-time step.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!otpEmail ? (
            <form onSubmit={handleSendCode} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="campus-email">College email</Label>
                <Input
                  id="campus-email"
                  type="email"
                  autoComplete="email"
                  placeholder={
                    emailDomains.length > 0
                      ? `you@${emailDomains[0]}`
                      : "you@college.edu"
                  }
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!emailError}
                  required
                />
                {domainHint && (
                  <p className="text-xs text-muted-foreground">
                    Use your {campusName} email ({domainHint})
                  </p>
                )}
                {emailError && (
                  <p className="text-xs text-destructive">{emailError}</p>
                )}
              </div>

              <Button type="submit" size="lg" disabled={sending} className="w-full">
                {sending ? "Sending code…" : "Send verification code"}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Buyers can browse and chat freely — verification is only for
                selling.
              </p>
            </form>
          ) : (
            <OtpStep email={otpEmail} onVerified={handleVerified} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
