"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, ArrowUpRight, User, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useToast } from "@/components/ui/Toast";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface NavUser {
  id: string;
  email: string;
  fullName?: string | null;
}

const NAV_LINKS = [
  { href: "/humanizer", label: "Humanizer" },
  { href: "/detector", label: "AI Detector" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/history", label: "History" },
  { href: "/pricing", label: "Free Access" },
];

export function NavbarClient({ user }: { user: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setSigningOut(true);
    await supabase.auth.signOut();
    setMobileOpen(false);
    toast({ title: "Signed out", type: "info" });
    router.push("/");
    router.refresh();
    setSigningOut(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07070a]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#101016] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/15 hover:bg-[#171721]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7C5CFF]/20 text-[#B4A2FF]">
                  <User className="h-3 w-3" />
                </span>
                <span className="max-w-[140px] truncate">
                  {user.fullName || user.email}
                </span>
              </Link>
              <Link
                href="/humanizer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-3.5 text-xs font-medium text-white shadow-sm transition-all hover:brightness-110"
              >
                Open Studio
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Log out"
                title="Log out"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#101016] px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-[#171721] hover:text-white cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-white"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#101016] text-zinc-300 hover:text-white md:hidden cursor-pointer"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0a0a0f] px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-300 hover:bg-white/[0.04] hover:text-white",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="my-2 border-t border-white/[0.08]" />
            {user ? (
              <>
                <Link
                  href="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/[0.04] hover:text-white"
                >
                  Settings ({user.fullName || user.email})
                </Link>
                <Link
                  href="/humanizer"
                  onClick={() => setMobileOpen(false)}
                  className="mt-1 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-sm font-medium text-white"
                >
                  Open Studio
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#101016] px-4 text-sm font-medium text-zinc-200 hover:bg-[#171721] cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Log out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#101016] text-sm font-medium text-zinc-200"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] text-sm font-medium text-white"
                >
                  Get Started
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
