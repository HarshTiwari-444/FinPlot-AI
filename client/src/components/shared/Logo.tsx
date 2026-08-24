import { cn } from "../../lib/utils";

interface LogoProps {
  className?: string;
  /** Size of the mark in px. */
  size?: number;
  withWordmark?: boolean;
}

/**
 * FinPilot AI brand mark — a stylised navigation/compass glyph in the brand
 * gradient, echoing the "pilot" metaphor. Pure SVG so it stays crisp.
 */
export function Logo({ className, size = 32, withWordmark = false }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="FinPilot AI"
      >
        <defs>
          <linearGradient id="fp-logo" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3B82F6" />
            <stop offset="0.5" stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="37" height="37" rx="11" stroke="url(#fp-logo)" strokeWidth="2.5" />
        {/* Upward navigation arrow = growth + piloting */}
        <path
          d="M20 9L29 29L20 24L11 29L20 9Z"
          fill="url(#fp-logo)"
          stroke="url(#fp-logo)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {withWordmark && (
        <span className="font-display text-lg font-bold tracking-tight">
          Fin<span className="text-gradient">Pilot</span>
        </span>
      )}
    </div>
  );
}
