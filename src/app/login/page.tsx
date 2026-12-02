import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Log in",
  description: "Sign in to your Humanly AI account.",
};

export default function LoginPage() {
  return <AuthForm mode="login" supabaseReady={isSupabaseConfigured()} />;
}
