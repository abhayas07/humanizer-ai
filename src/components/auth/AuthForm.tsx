"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { APP_LIMITS } from "@/lib/config/limits";

interface AuthFormProps {
  mode: "login" | "signup";
  supabaseReady: boolean;
}

export function AuthForm({ mode, supabaseReady }: AuthFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = React.useState(false);

  const isSignup = mode === "signup";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!supabaseReady) {
      setError(
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable authentication.",
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please fill in your email and password.");
      return;
    }

    if (isSignup && password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("Unable to initialize authentication client.");
      return;
    }

    setLoading(true);
    try {
      if (isSignup) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || trimmedEmail.split("@")[0],
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          toast({
            title: "Account created",
            description: "Welcome to Humanly AI.",
            type: "success",
          });
          router.push("/dashboard");
          router.refresh();
          return;
        }

        setConfirmationSent(true);
        toast({
          title: "Check your email",
          description: "We sent a confirmation link to verify your account.",
          type: "info",
        });
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        toast({
          title: "Signed in",
          description: "Welcome back to Humanly AI.",
          type: "success",
        });
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Unexpected authentication error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
      <div className="mb-8 flex justify-center">
        <Logo size="lg" />
      </div>

      <Card className="border-white/[0.1] shadow-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {isSignup ? "Create your free account" : "Welcome back"}
          </CardTitle>
          <CardDescription>
            {isSignup
              ? `Get ${APP_LIMITS.freeDailyRewrites} daily rewrites, saved history, and synced preferences.`
              : "Sign in to view your rewrite history and daily quota."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {!supabaseReady && (
            <div
              role="note"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                Supabase auth is not configured in this local environment. You can still use
                the{" "}
                <Link href="/humanizer" className="underline hover:text-white">
                  Humanizer Studio as a guest
                </Link>
                .
              </span>
            </div>
          )}

          {confirmationSent ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              <p className="font-medium text-emerald-100">Confirmation email sent</p>
              <p className="mt-1 text-xs leading-relaxed text-emerald-200/85">
                Please open the verification link sent to <strong>{email}</strong> to finish
                creating your account.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
                >
                  {error}
                </div>
              )}

              {isSignup && (
                <div className="relative">
                  <Input
                    label="Full name"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-9"
                  />
                  <User
                    className="pointer-events-none absolute top-[34px] left-3 h-4 w-4 text-zinc-500"
                    aria-hidden="true"
                  />
                </div>
              )}

              <div className="relative">
                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
                <Mail
                  className="pointer-events-none absolute top-[34px] left-3 h-4 w-4 text-zinc-500"
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  required
                  placeholder={isSignup ? "At least 6 characters" : "Enter your password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10 pl-9"
                />
                <Lock
                  className="pointer-events-none absolute top-[34px] left-3 h-4 w-4 text-zinc-500"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-[30px] right-2.5 rounded-md p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={loading}
              >
                {isSignup ? "Create Free Account" : "Sign in"}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-zinc-400">
            {isSignup ? "Already have an account? " : "Don't have an account yet? "}
            <Link
              href={isSignup ? "/login" : "/signup"}
              className="font-medium text-[#A58EFF] hover:text-[#C2B2FF]"
            >
              {isSignup ? "Sign in" : "Create one free"}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
