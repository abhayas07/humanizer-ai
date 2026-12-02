import type { Metadata } from "next";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { APP_LIMITS } from "@/lib/config/limits";

export const metadata: Metadata = {
  title: "Free Access",
  description:
    "Humanly AI is 100% free to use with no subscriptions, no paywalls, and no credit card required.",
};

export default function PricingPage() {
  const guestFeatures = [
    `${APP_LIMITS.guestDailyRewrites} fair-use rewrites per day without signing up`,
    `Up to ${APP_LIMITS.maxInputChars.toLocaleString()} characters per rewrite`,
    "All 5 writing modes (Casual, Professional, Academic, Simple, Creative)",
    "All 3 rewriting strengths (Light, Balanced, Strong)",
    `Up to ${APP_LIMITS.maxVariations} clean variations per rewrite`,
    "One-click copy and TXT download",
  ];

  const accountFeatures = [
    `${APP_LIMITS.freeDailyRewrites} fair-use rewrites per day — completely free`,
    `Up to ${APP_LIMITS.maxInputChars.toLocaleString()} characters per rewrite`,
    "All 5 writing modes and all 3 rewriting strengths",
    `Up to ${APP_LIMITS.maxVariations} clean variations per rewrite`,
    "Private searchable rewrite history saved in Supabase",
    "Saved default mode & strength preferences in Settings",
    "Usage dashboard with daily word & rewrite stats",
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="success" className="mb-4">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          100% Free — No Paid Plans
        </Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Every feature unlocked, completely free
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
          Humanly AI has no paid subscriptions, no locked modes, and no credit card
          prompts. Use it immediately as a guest or create a free account to save your
          rewrite history.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Guest Access */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Guest Access</CardTitle>
                <Badge variant="default">No Sign-up</Badge>
              </div>
              <CardDescription>
                Start refining text right away with zero account setup.
              </CardDescription>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight text-white">
                  Free
                </span>
                <span className="text-sm text-zinc-400">· no credit card</span>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 border-t border-white/[0.08] pt-6 text-sm text-zinc-300">
                {guestFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400"
                      aria-hidden="true"
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </div>

          <div className="px-6 pb-6 pt-2">
            <Link
              href="/humanizer"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-white/[0.12] bg-[#171721] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1f1f2d]"
            >
              Open Humanizer Now
            </Link>
          </div>
        </Card>

        {/* Free Account */}
        <Card className="flex flex-col justify-between border-[#7C5CFF]/35 bg-gradient-to-b from-[#141420] to-[#101016]">
          <div>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Free Account</CardTitle>
                <Badge variant="success">Full Access</Badge>
              </div>
              <CardDescription>
                Expanded daily fair-use allowance plus private history and synced presets.
              </CardDescription>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight text-white">
                  $0
                </span>
                <span className="text-sm text-zinc-400">forever · always free</span>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 border-t border-white/[0.08] pt-6 text-sm text-zinc-300">
                {accountFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#8E77FF]"
                      aria-hidden="true"
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </div>

          <div className="px-6 pb-6 pt-2">
            <Link
              href="/signup"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110"
            >
              Create Free Account
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
