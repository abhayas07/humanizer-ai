"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, Save, Shield, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import {
  APP_LIMITS,
  REWRITE_STRENGTHS,
  WRITING_MODES,
  type RewriteStrength,
  type WritingMode,
} from "@/lib/config/limits";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface SettingsClientProps {
  email: string;
  initialFullName: string;
  plan: string;
  initialMode: WritingMode;
  initialStrength: RewriteStrength;
}

export function SettingsClient({
  email,
  initialFullName,
  plan,
  initialMode,
  initialStrength,
}: SettingsClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState(initialFullName);
  const [defaultMode, setDefaultMode] = React.useState<WritingMode>(initialMode);
  const [defaultStrength, setDefaultStrength] =
    React.useState<RewriteStrength>(initialStrength);
  const [saving, setSaving] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [clearingHistory, setClearingHistory] = React.useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter a display name.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          defaultMode,
          defaultStrength,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast({
          title: "Save failed",
          description: data?.error || "Unable to update settings.",
          type: "error",
        });
        return;
      }
      toast({
        title: "Settings saved",
        description: "Your default writing preferences are updated.",
        type: "success",
      });
      router.refresh();
    } catch {
      toast({ title: "Network error saving settings", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setSigningOut(true);
    await supabase.auth.signOut();
    toast({ title: "Signed out", type: "info" });
    router.push("/");
    router.refresh();
  };

  const handleClearHistory = async () => {
    if (
      !window.confirm(
        "Permanently delete all saved rewrites in your account? This cannot be undone.",
      )
    ) {
      return;
    }
    setClearingHistory(true);
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Could not clear history", type: "error" });
        return;
      }
      toast({ title: "All rewrite history deleted", type: "success" });
    } catch {
      toast({ title: "Network error", type: "error" });
    } finally {
      setClearingHistory(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
      <div className="border-b border-white/[0.08] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage your profile, default humanizer presets, and session security.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile & Default Presets</CardTitle>
          <CardDescription>
            These defaults pre-populate the Humanizer Studio whenever you start a new
            session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <Input
              label="Account Email"
              value={email}
              disabled
              hint="Your login email address."
            />

            <Input
              label="Display Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              maxLength={80}
            />

            <div>
              <span className="mb-2 block text-xs font-medium tracking-wide text-zinc-300">
                Default Writing Mode
              </span>
              <div className="flex flex-wrap gap-2">
                {WRITING_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDefaultMode(m.id)}
                    className={cn(
                      "rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                      defaultMode === m.id
                        ? "border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-white"
                        : "border-white/[0.08] bg-[#0b0b10] text-zinc-400 hover:text-zinc-200",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium tracking-wide text-zinc-300">
                Default Rewriting Strength
              </span>
              <div className="grid grid-cols-3 gap-2 max-w-sm">
                {REWRITE_STRENGTHS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDefaultStrength(s.id)}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      defaultStrength === s.id
                        ? "border-[#4F7CFF]/60 bg-[#4F7CFF]/15 text-white"
                        : "border-white/[0.08] bg-[#0b0b10] text-zinc-400 hover:text-zinc-200",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" variant="primary" loading={saving}>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Free Allowance</CardTitle>
              <CardDescription>
                Daily fair-use limits reset automatically at 00:00 UTC. No paid tier required.
              </CardDescription>
            </div>
            <Badge variant="success" className="capitalize">
              100% {plan}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="text-sm text-zinc-300">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Shield className="h-4 w-4 text-[#8E77FF]" aria-hidden="true" />
            <span>
              Your active daily limit is{" "}
              <strong className="text-white">
                {APP_LIMITS.freeDailyRewrites} rewrites/day
              </strong>{" "}
              and up to{" "}
              <strong className="text-white">
                {APP_LIMITS.maxInputChars.toLocaleString()} characters
              </strong>{" "}
              per request.
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="border-rose-500/20">
        <CardHeader>
          <CardTitle>Session & Data Controls</CardTitle>
          <CardDescription>
            Sign out of this browser or clear your stored rewrite history.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={handleSignOut}
            loading={signingOut}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
          <Button
            variant="danger"
            onClick={handleClearHistory}
            loading={clearingHistory}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete All Rewrite History
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
