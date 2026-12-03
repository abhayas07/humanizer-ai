import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const FOOTER_LINKS = {
  Product: [
    { label: "Humanizer", href: "/humanizer" },
    { label: "AI Detector", href: "/detector" },
    { label: "Free Access", href: "/pricing" },
    { label: "Dashboard", href: "/dashboard" },
    { label: "Rewrite History", href: "/history" },
    { label: "Detection History", href: "/detector/history" },
  ],
  Account: [
    { label: "Sign in", href: "/login" },
    { label: "Create account", href: "/signup" },
    { label: "Settings", href: "/settings" },
  ],
  Resources: [
    { label: "How it works", href: "/#how-it-works" },
    { label: "Writing modes", href: "/#features" },
    { label: "FAQ", href: "/#faq" },
  ],
};

export function Footer() {
  const year = 2026;

  return (
    <footer className="border-t border-white/[0.08] bg-[#08080c]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-400">
              Thoughtful AI writing refinement built for clarity, natural rhythm,
              and faithful preservation of your facts and intent.
            </p>
            <p className="mt-4 text-xs text-zinc-500">
              No fabricated detector scores. Just cleaner, stronger prose.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-8 md:col-span-7">
            {Object.entries(FOOTER_LINKS).map(([group, links]) => (
              <div key={group}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  {group}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {links.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="text-sm text-zinc-400 transition-colors hover:text-white"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>&copy; {year} Humanly AI. All rights reserved.</p>
          <p>Built with Next.js, Supabase, and Google Gemini.</p>
        </div>
      </div>
    </footer>
  );
}
