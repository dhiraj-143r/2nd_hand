"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";

interface ApiEnvelope {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string; fields?: Record<string, string> };
}

/** Only allow same-app relative paths — prevents open-redirect via ?next=. */
function safeNextPath(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/";
}

/** Map redirect error codes to user-friendly messages. */
function googleErrorMessage(code: string | null): string | null {
  if (!code) return null;
  const messages: Record<string, string> = {
    google_cancelled: "Google Sign-In was cancelled. Please try again.",
    missing_code: "Google Sign-In failed. Please try again.",
    config_error: "Google Sign-In is not configured. Please contact support.",
    token_exchange: "Google Sign-In failed. Please try again.",
    no_id_token: "Google Sign-In failed. Please try again.",
    invalid_token: "Google Sign-In failed. Please try again.",
    verify_failed: "Google Sign-In failed. Please try again.",
    email_not_verified: "Your Google email is not verified.",
    db_error: "Something went wrong. Please try again.",
    jwt_error: "Something went wrong. Please try again.",
    server_error: "Something went wrong. Please try again.",
  };
  return messages[code] || "Google Sign-In failed. Please try again.";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justVerified = searchParams.get("verified") === "1";
  const nextPath = safeNextPath(searchParams.get("next"));
  const googleError = googleErrorMessage(searchParams.get("error"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFormError(null);
    setFieldErrors({});
    setNeedsVerification(false);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = (await res.json()) as ApiEnvelope;

      if (body.success) {
        // Hard navigation so the destination is rendered fresh WITH the new
        // auth cookie. router.push() would reuse the logged-out RSC cache and
        // appear to do nothing on the first click (the "click twice" bug).
        window.location.assign(nextPath);
        return;
      }

      if (body.error?.code === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
        setFormError(body.error.message);
      } else if (body.error?.code === "GOOGLE_ONLY") {
        setFormError(body.error.message);
      } else if (body.error?.fields) {
        setFieldErrors(body.error.fields);
      } else {
        setFormError(body.error?.message ?? "Login failed. Please try again.");
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  /** Send a fresh OTP, then take the user to the code-entry step on /signup. */
  async function handleGoVerify() {
    setRedirecting(true);
    try {
      await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      // Non-fatal: the OTP step has its own resend action.
    }
    router.push(`/signup?verify=${encodeURIComponent(email)}`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>Sign in to buy and sell campus essentials</CardDescription>
      </CardHeader>
      <CardContent>
        {justVerified && (
          <div className="mb-4 rounded-lg border border-green-600/30 bg-green-600/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            Email verified! You can log in now.
          </div>
        )}

        {/* Google OAuth redirect errors */}
        {googleError && (
          <div className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {googleError}
          </div>
        )}

        {/* Google Sign-In */}
        <GoogleSignInButton nextPath={nextPath} />

        {/* Divider */}
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">or</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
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
            {fieldErrors.email && (
              <p className="text-xs text-destructive">{fieldErrors.email}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!fieldErrors.password}
              required
            />
            {fieldErrors.password && (
              <p className="text-xs text-destructive">{fieldErrors.password}</p>
            )}
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          {needsVerification && (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm">
              <span>We&apos;ll send a fresh 6-digit code to your email.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGoVerify}
                disabled={redirecting}
              >
                {redirecting ? "Sending code..." : "Verify email now"}
              </Button>
            </div>
          )}

          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? "Logging in..." : "Log in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          New to CampusKart?{" "}
          <Link href="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
