import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { APP_META } from "@/lib/config/limits";

export const metadata: Metadata = {
  title: {
    default: `${APP_META.name} — ${APP_META.tagline}`,
    template: `%s | ${APP_META.name}`,
  },
  description: APP_META.description,
  keywords: [
    "AI writing assistant",
    "AI humanizer",
    "writing clarity",
    "prose editor",
    "tone rewriting",
    "Humanly AI",
  ],
  openGraph: {
    title: `${APP_META.name} — ${APP_META.tagline}`,
    description: APP_META.description,
    type: "website",
    siteName: APP_META.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_META.name} — ${APP_META.tagline}`,
    description: APP_META.description,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#07070a] text-zinc-100 selection:bg-[#7C5CFF]/30 selection:text-white">
        <ToastProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#7C5CFF] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
          >
            Skip to main content
          </a>
          <Navbar />
          <main id="main-content" className="flex-1 flex flex-col">
            {children}
          </main>
          <Footer />
        </ToastProvider>
      </body>
    </html>
  );
}
