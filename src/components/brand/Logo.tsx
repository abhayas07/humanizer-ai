import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

export function Logo({
  href = "/",
  size = "md",
  showWordmark = true,
  className,
}: LogoProps) {
  const iconDimensions =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-[17px]";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative inline-flex items-center justify-center rounded-lg border border-white/12 bg-gradient-to-br from-[#1b192b] via-[#13131c] to-[#0d0d14] shadow-sm",
          iconDimensions,
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
        >
          <defs>
            <linearGradient id="humanlyMarkGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9B82FF" />
              <stop offset="100%" stopColor="#4F7CFF" />
            </linearGradient>
          </defs>
          <path
            d="M8.5 7.5V24.5M23.5 7.5V24.5"
            stroke="url(#humanlyMarkGrad)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M8.5 16.5C11.5 13 14 13 16 16C18 19 20.5 19 23.5 15.5"
            stroke="#F4F4F6"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showWordmark && (
        <span className={cn("font-semibold tracking-tight text-white", textSize)}>
          Humanly<span className="text-[#8E77FF]"> AI</span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7c5cff]"
      aria-label="Humanly AI Home"
    >
      {content}
    </Link>
  );
}
