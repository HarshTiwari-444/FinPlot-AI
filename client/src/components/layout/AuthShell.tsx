import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { type ReactNode } from "react";
import { Logo } from "../shared/Logo";
import { ThemeToggle } from "../shared/ThemeToggle";
import { ShieldCheck, Sparkles, TrendingUp } from "lucide-react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const HIGHLIGHTS = [
  { icon: Sparkles, text: "AI answers grounded in your own transactions" },
  { icon: TrendingUp, text: "Transparent cash-flow forecasting" },
  { icon: ShieldCheck, text: "Bank-grade isolation of your financial data" },
];

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const reduce = useReducedMotion();
  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="aurora left-[-10%] top-[-10%] h-[420px] w-[420px] bg-brand-blue/25" />
        <div className="aurora bottom-[-10%] right-[-5%] h-[380px] w-[380px] bg-brand-violet/20" />
      </div>

      {/* Brand panel (desktop only) */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border/60 bg-card/30 p-10 backdrop-blur-xl lg:flex">
        <Link to="/" className="focus-ring w-fit rounded-lg">
          <Logo size={34} withWordmark />
        </Link>
        <div className="max-w-md">
          <h2 className="font-display text-4xl font-bold leading-tight tracking-tight">
            Turn your money data into <span className="text-gradient">smarter decisions.</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map((h, i) => (
              <motion.li
                key={i}
                className="flex items-center gap-3 text-muted-foreground"
                initial={reduce ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.1 }}
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
                  <h.icon className="h-4 w-4" />
                </span>
                {h.text}
              </motion.li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} FinPilot AI · Intelligent Personal Finance Controller
        </p>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-col">
        <div className="flex items-center justify-between p-5 lg:justify-end lg:p-6">
          <Link to="/" className="focus-ring rounded-lg lg:hidden">
            <Logo size={28} withWordmark />
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12">
          <motion.div
            className="w-full max-w-md"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
              <p className="mt-2 text-muted-foreground">{subtitle}</p>
            </div>
            {children}
            <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
