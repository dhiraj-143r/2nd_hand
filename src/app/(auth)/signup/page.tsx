"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";

interface ApiEnvelope {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string; fields?: Record<string, string> };
}

interface Campus {
  id: string;
  name: string;
  slug: string;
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

// ---------------- OTP input (6 boxes, auto-advance, paste, auto-submit) ----------------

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
    // Handles both single keystrokes and paste into any box.
    const next = (value.slice(0, index) + digits).slice(0, OTP_LENGTH);
    commit(next);
    const focusIndex = Math.min(next.length, OTP_LENGTH - 1);
    refs.current[focusIndex]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value.length > 0) {
        // Predictable rule: backspace always deletes the last entered digit
        // and moves focus to the now-empty box.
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
          maxLength={OTP_LENGTH} // allow paste of full code into any box
          value={value[i] ?? ""}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          disabled={disabled}
          aria-invalid={invalid}
          aria-label={`Digit ${i + 1}`}
          autoFocus={i === 0}
          className="h-11 w-10 px-0 text-center text-lg font-semibold"
        />
      ))}
    </div>
  );
}

// ---------------- OTP verification step ----------------

function OtpStep({ email }: { email: string }) {
  const router = useRouter();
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
        const res = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, otp: code }),
        });
        const body = (await res.json()) as ApiEnvelope;
        if (body.success) {
          setVerified(true);
          router.push("/login?verified=1");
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
    [email, router]
  );

  async function handleResend() {
    setResending(true);
    setResendNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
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
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Enter the code</CardTitle>
        <CardDescription>
          We sent a 6-digit code to{" "}
          <span className="font-medium text-foreground">{maskEmail(email)}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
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
              Verified! Taking you to login…
            </p>
          )}
          {error && <p className="text-center text-sm text-destructive">{error}</p>}
        </div>

        {process.env.NODE_ENV === "development" && (
          <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            Dev mode: the code is printed in the server console and appended to{" "}
            <code>.dev-mail.log</code> in the project root.
          </p>
        )}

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

        <p className="text-center text-sm text-muted-foreground">
          Wrong email?{" "}
          <Link href="/signup" className="font-medium text-primary hover:underline">
            Start over
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

// ---------------- Signup form step ----------------

function SignupFlow() {
  const searchParams = useSearchParams();
  // Login's unverified-account path deep-links here: /signup?verify=<email>
  const verifyParam = searchParams.get("verify");

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [campusId, setCampusId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hostel, setHostel] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [otpEmail, setOtpEmail] = useState<string | null>(
    verifyParam && verifyParam.includes("@") ? verifyParam.toLowerCase() : null
  );

  // Load the campus picker options. Preselect when only one campus exists.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/campuses");
        const body = (await res.json()) as ApiEnvelope & {
          data?: { campuses?: Campus[] };
        };
        if (cancelled || !body.success) return;
        const list = body.data?.campuses ?? [];
        setCampuses(list);
        if (list.length === 1) setCampusId(list[0].id);
      } catch {
        // Non-fatal: the field stays empty and the form will require a choice.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCampus = campuses.find((c) => c.id === campusId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campusId,
          name,
          email,
          password,
          hostel: hostel.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const body = (await res.json()) as ApiEnvelope;

      if (body.success) {
        setOtpEmail(email.trim().toLowerCase());
        return;
      }
      if (body.error?.fields) {
        setFieldErrors(body.error.fields);
        setFormError(body.error.message === "Invalid input" ? null : body.error.message);
      } else {
        setFormError(body.error?.message ?? "Signup failed. Please try again.");
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (otpEmail) {
    return <OtpStep email={otpEmail} />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>
          Pick your campus and create an account — you can use any email
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Google Sign-In — fastest path */}
        <GoogleSignInButton />

        {/* Divider */}
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">or sign up with email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="campus">Campus</Label>
            <Select
              items={campuses.map((c) => ({ value: c.id, label: c.name }))}
              value={campusId}
              onValueChange={(value) => setCampusId(String(value))}
            >
              <SelectTrigger
                id="campus"
                className="w-full"
                aria-invalid={!!fieldErrors.campusId}
              >
                <SelectValue placeholder="Select your campus" />
              </SelectTrigger>
              <SelectContent>
                {campuses.map((campus) => (
                  <SelectItem key={campus.id} value={campus.id}>
                    {campus.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldErrors.campusId && (
              <p className="text-xs text-destructive">{fieldErrors.campusId}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!fieldErrors.name}
              required
            />
            {fieldErrors.name && (
              <p className="text-xs text-destructive">{fieldErrors.name}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!fieldErrors.email}
              required
            />
            <p className="text-xs text-muted-foreground">
              Any email works — college email can be verified later for selling
            </p>
            {fieldErrors.email && (
              <p className="text-xs text-destructive">{fieldErrors.email}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hostel">
              Hostel <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="hostel"
              placeholder="e.g. Gnana Bhavan"
              value={hostel}
              onChange={(e) => setHostel(e.target.value)}
              aria-invalid={!!fieldErrors.hostel}
            />
            {fieldErrors.hostel && (
              <p className="text-xs text-destructive">{fieldErrors.hostel}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">
              WhatsApp number{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              placeholder="e.g. 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={!!fieldErrors.phone}
            />
            <p className="text-xs text-muted-foreground">
              Get a WhatsApp ping when new items are posted. Never shown to
              other students — manage anytime in your profile.
            </p>
            {fieldErrors.phone && (
              <p className="text-xs text-destructive">{fieldErrors.phone}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!fieldErrors.password}
              required
            />
            <p className="text-xs text-muted-foreground">
              At least 8 characters, with a letter and a number.
            </p>
            {fieldErrors.password && (
              <p className="text-xs text-destructive">{fieldErrors.password}</p>
            )}
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? "Creating account..." : "Sign up"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupFlow />
    </Suspense>
  );
}
