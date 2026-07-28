"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface AdminCampus {
  id: string;
  name: string;
  slug: string;
  emailDomains: string[];
  active: boolean;
  visibleCampusIds: string[];
  requireVerificationToSell: boolean;
  requireApprovalToList: boolean;
  whatsappNewItemAlerts: boolean;
  whatsappMessageAlerts: boolean;
  userCount: number;
  itemCount: number;
  representatives?: { email: string; name: string; title: string }[];
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((x) => s.has(x));
}

export function CampusManager({ campuses }: { campuses: AdminCampus[] }) {
  return (
    <div className="space-y-6">
      <AddCampusForm />
      <ul className="space-y-4">
        {campuses.map((campus) => (
          <li key={campus.id}>
            <CampusCard
              campus={campus}
              others={campuses.filter((c) => c.id !== campus.id)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddCampusForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [domains, setDomains] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, startTransition] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const emailDomains = domains
      .split(/[,\s]+/)
      .map((d) => d.trim().toLowerCase().replace(/^@+/, ""))
      .filter(Boolean);
    try {
      const res = await fetch("/api/admin/campuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug, emailDomains }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrors(
          json?.error?.fields ?? {
            form: json?.error?.message ?? "Could not create campus.",
          }
        );
        return;
      }
      setName("");
      setSlug("");
      setDomains("");
      startTransition(() => router.refresh());
    } catch {
      setErrors({ form: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-border/70 p-4"
    >
      <div className="flex items-center gap-2">
        <Plus aria-hidden className="size-4 text-primary" />
        <h2 className="text-sm font-semibold">Add campus</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="campus-name">Name</Label>
          <Input
            id="campus-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hi-Tech Institute"
            maxLength={80}
            required
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="campus-slug">Slug</Label>
          <Input
            id="campus-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="e.g. hi-tech"
            maxLength={60}
            required
          />
          {errors.slug && (
            <p className="text-xs text-destructive">{errors.slug}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="campus-domains">Email domains</Label>
        <Input
          id="campus-domains"
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
          placeholder="hitech.edu.in, alumni.hitech.edu.in"
        />
        <p className="text-xs text-muted-foreground">
          Comma or space separated. 1–5 domains (e.g. hitech.edu.in) — write
          the domain only, without the “@”. Each slug must be unique.
        </p>
        {errors.emailDomains && (
          <p className="text-xs text-destructive">{errors.emailDomains}</p>
        )}
      </div>

      {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}

      <Button type="submit" disabled={busy}>
        {busy ? "Creating…" : "Create campus"}
      </Button>
    </form>
  );
}

function CampusCard({
  campus,
  others,
}: {
  campus: AdminCampus;
  others: AdminCampus[];
}) {
  const router = useRouter();
  const [active, setActive] = useState(campus.active);
  const [visible, setVisible] = useState<string[]>(campus.visibleCampusIds);
  const [requireVerify, setRequireVerify] = useState(campus.requireVerificationToSell);
  const [requireApproval, setRequireApproval] = useState(campus.requireApprovalToList);
  const [waNewItem, setWaNewItem] = useState(campus.whatsappNewItemAlerts);
  const [waMessage, setWaMessage] = useState(campus.whatsappMessageAlerts);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [, startTransition] = useTransition();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const canDelete = campus.userCount === 0 && campus.itemCount === 0;

  const dirty =
    active !== campus.active ||
    !sameSet(visible, campus.visibleCampusIds) ||
    requireVerify !== campus.requireVerificationToSell ||
    waNewItem !== campus.whatsappNewItemAlerts ||
    waMessage !== campus.whatsappMessageAlerts;

  async function del() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/campuses/${campus.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setDeleteError(json?.error?.message ?? "Could not delete campus.");
        return;
      }
      setDeleteOpen(false);
      startTransition(() => router.refresh());
    } catch {
      setDeleteError("Network error. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  function toggleVisible(id: string) {
    setSaved(false);
    setVisible((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/campuses/${campus.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active,
          visibleCampusIds: visible,
          requireVerificationToSell: requireVerify,
          requireApprovalToList: requireApproval,
          whatsappNewItemAlerts: waNewItem,
          whatsappMessageAlerts: waMessage,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Could not save changes.");
        return;
      }
      setSaved(true);
      startTransition(() => router.refresh());
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{campus.name}</h3>
            <Badge variant="outline">{campus.slug}</Badge>
            <Badge variant={active ? "default" : "secondary"}>
              {active ? "Active" : "Inactive"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {campus.emailDomains.join(", ") || "no domains"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {campus.userCount} students · {campus.itemCount} items
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Label
            htmlFor={`active-${campus.id}`}
            className="cursor-pointer text-xs text-muted-foreground"
          >
            Active
          </Label>
          <Switch
            id={`active-${campus.id}`}
            checked={active}
            onCheckedChange={(v) => {
              setSaved(false);
              setActive(v);
            }}
          />
        </div>
      </div>

      {others.length > 0 && (
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs font-medium">
            Can also browse items from{" "}
            <span className="font-normal text-muted-foreground">
              (none = only its own listings)
            </span>
          </p>
          <div className="mt-2 space-y-1.5">
            {others.map((o) => (
              <Label
                key={o.id}
                className="flex cursor-pointer items-center gap-2 text-sm font-normal"
              >
                <Checkbox
                  checked={visible.includes(o.id)}
                  onCheckedChange={() => toggleVisible(o.id)}
                />
                {o.name}
                <span className="text-xs text-muted-foreground">({o.slug})</span>
              </Label>
            ))}
          </div>
        </div>
      )}

      {/* Seller verification toggle */}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Require college email to sell</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            When on, sellers must verify a college email before posting.
            Buyers can browse and message freely.
          </p>
        </div>
        <Switch
          id={`verify-${campus.id}`}
          checked={requireVerify}
          onCheckedChange={(v) => {
            setSaved(false);
            setRequireVerify(v);
          }}
        />
      </div>

      {/* Listing approval toggle — auto-saves on change */}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Require admin approval to list</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            When on, new listings must be approved by an admin before
            they appear in browse.
          </p>
        </div>
        <Switch
          id={`approval-${campus.id}`}
          checked={requireApproval}
          disabled={busy}
          onCheckedChange={async (v) => {
            setRequireApproval(v);
            setBusy(true);
            try {
              const res = await fetch(`/api/admin/campuses/${campus.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ requireApprovalToList: v }),
              });
              const json = await res.json().catch(() => null);
              if (!res.ok || !json?.success) {
                setRequireApproval(!v); // revert on failure
                setError("Could not save approval setting.");
              }
              startTransition(() => router.refresh());
            } catch {
              setRequireApproval(!v);
              setError("Network error saving approval setting.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>

      {/* WhatsApp Alerts toggles */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">WhatsApp: New Items</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Notify opted-in students when new items are posted.
            </p>
          </div>
          <Switch
            id={`wa-item-${campus.id}`}
            checked={waNewItem}
            onCheckedChange={(v) => {
              setSaved(false);
              setWaNewItem(v);
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">WhatsApp: Messages</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Notify users about unread messages.
            </p>
          </div>
          <Switch
            id={`wa-msg-${campus.id}`}
            checked={waMessage}
            onCheckedChange={(v) => {
              setSaved(false);
              setWaMessage(v);
            }}
          />
        </div>
      </div>
      <CampusRoleManager campus={campus} />

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={save} disabled={!dirty || busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
        {saved && !dirty && (
          <span className="text-xs font-medium text-primary">Saved ✓</span>
        )}
        {error && <span className="text-xs text-destructive">{error}</span>}

        <div className="ml-auto">
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger
              render={
                <Button variant="destructive" size="sm" disabled={!canDelete} />
              }
            >
              <Trash2 aria-hidden data-icon="inline-start" />
              Delete
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete “{campus.name}”?</DialogTitle>
                <DialogDescription>
                  This permanently removes the campus. Students will no longer
                  be able to sign up with its email domain. This can&apos;t be
                  undone.
                </DialogDescription>
              </DialogHeader>
              {deleteError && (
                <p className="text-sm text-destructive">{deleteError}</p>
              )}
              <DialogFooter>
                <DialogClose render={<Button variant="ghost" />}>
                  Cancel
                </DialogClose>
                <Button
                  variant="destructive"
                  onClick={del}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete permanently"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      {!canDelete && (
        <p className="text-xs text-muted-foreground">
          To delete this campus, it must have 0 students and 0 items
          (deactivate it instead).
        </p>
      )}
    </div>
  );
}

function CampusRoleManager({ campus }: { campus: AdminCampus }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const [success, setSuccess] = useState(false);

  async function assignRole(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch("/api/admin/campus-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, title }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Could not assign role.");
        return;
      }
      setEmail("");
      setTitle("");
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      startTransition(() => router.refresh());
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function removeRole(userEmail: string) {
    if (!confirm(`Remove role from ${userEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/campus-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: userEmail, title: null }),
      });
      if (res.ok) {
        startTransition(() => router.refresh());
      } else {
        setError("Could not remove role.");
      }
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg bg-amber-500/10 p-3 border border-amber-500/20">
      <p className="text-sm font-semibold text-amber-700 dark:text-amber-500 mb-2 flex items-center gap-2">
        <span className="text-base">👑</span> Premium Campus Representatives
      </p>
      
      {campus.representatives && campus.representatives.length > 0 && (
        <ul className="space-y-2 mb-4">
          {campus.representatives.map((rep) => (
            <li key={rep.email} className="flex items-center justify-between bg-background p-2 rounded-md text-sm border shadow-sm">
              <div>
                <p className="font-medium">{rep.name} <span className="text-muted-foreground font-normal">({rep.email})</span></p>
                <p className="text-xs text-amber-600 font-semibold">{rep.title}</p>
              </div>
              <Button type="button" variant="ghost" size="sm" className="h-8 text-destructive" onClick={() => removeRole(rep.email)} disabled={busy}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={assignRole} className="flex gap-2 items-end">
        <div className="grid grid-cols-2 gap-2 flex-1">
          <div className="space-y-1">
            <Label className="text-xs" htmlFor={`email-${campus.id}`}>User Email</Label>
            <Input id={`email-${campus.id}`} required type="email" placeholder="student@college.edu" value={email} onChange={e => setEmail(e.target.value)} className="h-8 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs" htmlFor={`title-${campus.id}`}>Title (e.g. Campus Head)</Label>
            <Input id={`title-${campus.id}`} required placeholder="Campus Lead" value={title} onChange={e => setTitle(e.target.value)} className="h-8 text-sm" />
          </div>
        </div>
        <Button type="submit" size="sm" className="h-8 shrink-0 bg-amber-600 hover:bg-amber-700 text-white" disabled={busy}>
          {busy ? "Saving..." : "Assign"}
        </Button>
      </form>
      {error && <p className="text-xs text-destructive mt-2">{error}</p>}
      {success && <p className="text-xs text-green-600 mt-2">Successfully assigned role!</p>}
    </div>
  );
}
