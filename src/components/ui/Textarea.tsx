import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="text-xs font-medium tracking-wide text-zinc-300"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          className={cn(
            "w-full rounded-xl border border-white/[0.08] bg-[#0b0b10] px-4 py-3 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-[#7c5cff]/70 focus:outline-none focus:ring-2 focus:ring-[#7c5cff]/20 disabled:cursor-not-allowed disabled:opacity-60",
            error && "border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/20",
            className,
          )}
          {...props}
        />
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>
    );
  },
);
Textarea.displayName = "Textarea";
