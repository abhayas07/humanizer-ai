import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a free Humanly AI account for daily rewrites and saved history.",
};

export default function SignupPage() {
  return <AuthForm mode="signup" supabaseReady={isSupabaseConfigured()} />;
}
