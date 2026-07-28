"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

/** Only allow same-app relative paths — prevents open-redirect via ?next=. */
function safeNextPath(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/browse";
}

/**
 * Detect whether the visitor is logged in by checking for the httpOnly access
 * token. We can't read httpOnly cookies from JS, so we call a tiny endpoint
 * that echoes back `{ loggedIn: true/false }`. To avoid an extra endpoint we
 * simply try the auth-version first and fall back to the guest route.
 */
function useIsLoggedIn(): boolean | null {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    // Simple heuristic: if a refresh token cookie is present we are logged in.
    // The refresh cookie is httpOnly so JS can't read it. Instead, we detect
    // by seeing if the guest_campus cookie is set (guest flow) or assume
    // logged-in and let the API call fail-over gracefully.
    // A reliable approach: try the auth endpoint first; if it 401s, use guest.
    setLoggedIn(null); // will be resolved in handleSubmit
  }, []);

  return loggedIn;
}

function CampusPickerForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [campusId, setCampusId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingCampuses, setLoadingCampuses] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/campuses");
        const body = (await res.json()) as ApiEnvelope & {
          data?: { campuses?: Campus[] };
        };
        if (body.success) {
          const list = body.data?.campuses ?? [];
          setCampuses(list);
          if (list.length === 1) setCampusId(list[0].id);
        }
      } catch {
        // Non-fatal: the field stays empty and the form will require a choice.
      } finally {
        setLoadingCampuses(false);
      }
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!campusId) {
      setError("Please select your campus.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      // Try the authenticated endpoint first. If it 401s the user is a guest
      // and we fall back to the guest endpoint that just sets a cookie.
      let res = await fetch("/api/auth/select-campus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campusId }),
      });

      if (res.status === 401) {
        // Guest user — use the guest endpoint instead.
        res = await fetch("/api/guest/select-campus", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campusId }),
        });
      }

      const body = (await res.json()) as ApiEnvelope;

      if (body.success) {
        window.location.assign(nextPath);
        return;
      }
      setError(
        body.error?.fields?.campusId ??
          body.error?.message ??
          "Could not set campus. Please try again."
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-primary/10">
              <Building2 aria-hidden className="size-7 text-primary" />
            </div>
            <CardTitle className="text-xl">Select your campus</CardTitle>
            <CardDescription>
              Pick your campus so you see listings from your college.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {loadingCampuses ? (
                <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                  Loading campuses…
                </div>
              ) : campuses.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  No campuses available right now. Please check back later.
                </p>
              ) : (
                <Select
                  items={campuses.map((c) => ({ value: c.id, label: c.name }))}
                  value={campusId}
                  onValueChange={(value) => setCampusId(String(value))}
                >
                  <SelectTrigger className="w-full">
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
              )}

              {error && <p className="text-sm text-destructive">{error}</p>}

              <Button
                type="submit"
                size="lg"
                disabled={loading || !campusId}
                className="w-full"
              >
                {loading ? "Setting campus…" : "Continue"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SelectCampusPage() {
  return (
    <Suspense fallback={null}>
      <CampusPickerForm />
    </Suspense>
  );
}
