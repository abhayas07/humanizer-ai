import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileText,
  Layers,
  ShieldCheck,
  Sliders,
  Sparkles,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { FaqAccordion, type FaqItem } from "@/components/landing/FaqAccordion";
import { APP_LIMITS } from "@/lib/config/limits";

export const metadata: Metadata = {
  title: "Humanly AI — Write Clearly. Sound Unmistakably Human.",
  description:
    "Refine stiff or overly mechanical drafts into natural, clear, well-paced prose while preserving every fact, name, and figure.",
};

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Meaning & Fact Preservation",
    description:
      "Names, dates, statistics, technical terms, and core arguments stay accurate — never distorted by random synonym swapping.",
  },
  {
    icon: Sliders,
    title: "5 Distinct Writing Modes",
    description:
      "Switch smoothly between Casual, Professional, Academic, Simple, and Creative tones depending on your audience.",
  },
  {
    icon: Zap,
    title: "3 Rewriting Strength Levels",
    description:
      "Choose Light for subtle polish, Balanced for natural flow, or Strong for deeper structural clarity.",
  },
  {
    icon: Layers,
    title: "Up to 3 Clean Variations",
    description:
      "Compare multiple natural phrasings side by side without explanatory filler or chatty preamble.",
  },
  {
    icon: FileText,
    title: "Side-by-Side Workspace",
    description:
      "Track live word and character counts, inspect revisions cleanly, copy in one click, or export directly as TXT.",
  },
  {
    icon: Sparkles,
    title: "Saved History & Daily Quotas",
    description:
      "Sign in for a free daily allowance, searchable rewrite history, and saved default preferences.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Paste your draft",
    description:
      "Drop in an email, essay paragraph, report summary, or article draft and choose your target mode and strength.",
  },
  {
    step: "02",
    title: "Refine structure & flow",
    description:
      "Humanly AI smooths repetitive cadence, clarifies awkward phrasing, and preserves all original facts and context.",
  },
  {
    step: "03",
    title: "Compare & export",
    description:
      "Review up to three clean rewrite variations side by side, copy your favorite, or download it as a TXT file.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "How does Humanly AI improve my writing without changing the meaning?",
    answer:
      "Humanly AI focuses on sentence rhythm, transitions, and clarity rather than blind synonym replacement. Prompts are structured to keep names, numbers, dates, citations, and factual claims intact while removing stiff or repetitive phrasing.",
  },
  {
    question: "What writing modes and strength levels are supported?",
    answer:
      "You can select from Casual, Professional, Academic, Simple, and Creative modes, paired with Light, Balanced, or Strong rewriting intensity.",
  },
  {
    question: "Do you guarantee bypassing AI detectors?",
    answer:
      "No. Humanly AI does not make false detector-bypass guarantees or display fabricated detection scores. Our focus is genuine writing improvement: readability, natural flow, and faithful preservation of your message.",
  },
  {
    question: "Can I try Humanly AI without creating an account?",
    answer: `Yes. Guests receive up to ${APP_LIMITS.guestDailyRewrites} rewrites per day without signing in. Creating a free account increases your quota to ${APP_LIMITS.freeDailyRewrites} rewrites per day and unlocks saved history and preferences.`,
  },
  {
    question: "Is my rewrite history private?",
    answer:
      "Yes. Authenticated rewrite history and usage records are stored in Supabase PostgreSQL protected by Row Level Security policies so only you can view or delete your own data.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative overflow-hidden">
      {/* Restrained subtle background gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[540px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(124,92,255,0.16),transparent)]"
      />

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6 sm:pt-24 sm:pb-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="accent" className="mb-6">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            AI Writing Refinement Studio
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
            Turn stiff drafts into{" "}
            <span className="bg-gradient-to-r from-[#A58EFF] via-[#8E77FF] to-[#5F8BFF] bg-clip-text text-transparent">
              clear, natural prose
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Humanly AI improves readability, sentence cadence, and tone while preserving
            every fact, figure, and important detail from your original text.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/humanizer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-6 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 sm:w-auto"
            >
              Open Humanizer
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-white/[0.12] bg-[#101016] px-6 text-sm font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-[#171721] sm:w-auto"
            >
              100% Free Access
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#8E77FF]" aria-hidden="true" />
              {APP_LIMITS.guestDailyRewrites} guest rewrites daily
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#8E77FF]" aria-hidden="true" />
              {APP_LIMITS.freeDailyRewrites} free account rewrites daily
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#8E77FF]" aria-hidden="true" />
              Up to 3 variations per rewrite
            </span>
          </div>
        </div>

        {/* Hero Side-by-Side Comparison Showcase */}
        <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-white/[0.09] bg-[#0e0e14] p-3 shadow-2xl sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-3 pb-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#7C5CFF]" aria-hidden="true" />
              <span>Workspace Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="default">Mode: Professional</Badge>
              <Badge variant="accent">Strength: Balanced</Badge>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-[#09090d] p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">Original Draft</span>
                <span>43 words</span>
              </div>
              <p className="text-sm leading-relaxed text-zinc-400">
                In today&apos;s fast-paced business environment, it is of utmost importance
                that our Q3 product launch leverages cross-functional synergies in order to
                deliver an optimal customer experience and achieve our target of 18%
                retention growth by October 15.
              </p>
            </div>

            <div className="rounded-xl border border-[#7C5CFF]/25 bg-[#12121b] p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
                <span className="font-medium text-white">Humanized Output — Variation 1</span>
                <span className="text-[#A58EFF]">35 words</span>
              </div>
              <p className="text-sm leading-relaxed text-zinc-100">
                For our Q3 product launch to succeed, our teams need to work closely
                together from the start. That alignment will help us deliver a smoother
                customer experience and hit our 18% retention growth target by October 15.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-t border-white/[0.07] bg-[#09090d] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8E77FF]">
              Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Built for writers who care about accuracy and voice
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Every control is designed to give you deliberate editorial polish without
              losing the facts or personality behind your words.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="transition-colors hover:border-white/[0.15] hover:bg-[#13131b]"
                >
                  <CardHeader>
                    <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#171722] text-[#9B82FF]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle>{feature.title}</CardTitle>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-white/[0.07] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8E77FF]">
              Workflow
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Three steps from rough draft to ready prose
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((item) => (
              <Card key={item.step} className="relative overflow-hidden">
                <CardHeader>
                  <span className="font-mono text-xs font-semibold text-[#8E77FF]">
                    STEP {item.step}
                  </span>
                  <CardTitle className="mt-1 text-lg">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-white/[0.07] bg-[#09090d] py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8E77FF]">
              FAQ
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Common questions
            </h2>
          </div>

          <FaqAccordion items={FAQS} />
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-white/[0.07] py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-white/[0.1] bg-gradient-to-br from-[#14141e] via-[#101016] to-[#0c0c12] px-6 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Ready to sharpen your next draft?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Start rewriting immediately as a guest, or create a free account to unlock
              daily history and preferences.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/humanizer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-6 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 sm:w-auto"
              >
                Launch Humanizer
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] px-6 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.07] sm:w-auto"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
