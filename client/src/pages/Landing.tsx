import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Bot,
  PieChart,
  Wallet,
  LayoutDashboard,
  Zap,
  Play,
} from "lucide-react";
import { useState } from "react";
import { Logo } from "../components/shared/Logo";
import { ThemeToggle } from "../components/shared/ThemeToggle";
import { Button } from "../components/ui/button";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cn } from "../lib/utils";

// ── Floating hero chips ──────────────────────────────────────────
interface Chip {
  label: string;
  value: string;
  accent: string;
  className: string;
  delay: number;
}

const CHIPS: Chip[] = [
  { label: "Monthly Income", value: "₹65,000", accent: "text-success", className: "left-[2%] top-[14%]", delay: 0 },
  { label: "Monthly Expenses", value: "₹22,500", accent: "text-warning", className: "right-[1%] top-[8%]", delay: 0.6 },
  { label: "Savings Rate", value: "+65.4%", accent: "text-info", className: "left-[6%] bottom-[16%]", delay: 1.1 },
  { label: "Financial Health", value: "78 / 100", accent: "text-primary", className: "right-[3%] bottom-[10%]", delay: 0.3 },
];

function FloatingChip({ chip }: { chip: Chip }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={cn("absolute z-20 hidden md:block", chip.className)}
      initial={{ opacity: 0, scale: 0.85, y: 10 }}
      animate={
        reduce
          ? { opacity: 1, scale: 1, y: 0 }
          : { opacity: 1, scale: 1, y: [0, -12, 0] }
      }
      transition={
        reduce
          ? { duration: 0.4, delay: chip.delay }
          : {
              opacity: { duration: 0.5, delay: chip.delay },
              scale: { duration: 0.5, delay: chip.delay },
              y: { duration: 5, repeat: Infinity, ease: "easeInOut", delay: chip.delay },
            }
      }
    >
      <div className="glass-strong rounded-2xl px-4 py-3 shadow-card">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{chip.label}</p>
        <p className={cn("font-display text-lg font-bold tabular", chip.accent)}>{chip.value}</p>
      </div>
    </motion.div>
  );
}

// ── Feature data ─────────────────────────────────────────────────
const FEATURES = [
  {
    icon: Bot,
    title: "Ask My Money",
    desc: "A conversational AI assistant that answers questions using your real financial data — never generic advice.",
  },
  {
    icon: Sparkles,
    title: "Automated Insights",
    desc: "Spending shifts, saving opportunities and budget warnings surfaced automatically from your transactions.",
  },
  {
    icon: TrendingUp,
    title: "Cash-flow Forecast",
    desc: "A transparent statistical projection of your future balance across 7, 30 or 90 days — clearly labelled as an estimate.",
  },
  {
    icon: PieChart,
    title: "Rich Analytics",
    desc: "Interactive donut, bar and line charts computed live from your database — spending by category, income vs expense and more.",
  },
  {
    icon: Wallet,
    title: "Smart Budgets",
    desc: "Per-category monthly limits with real progress and proactive alerts as you approach or exceed them.",
  },
  {
    icon: LayoutDashboard,
    title: "Draggable Dashboard",
    desc: "Arrange widgets exactly how you think. Reorder, hide and reset — your layout is saved to your account.",
  },
];

const STEPS = [
  { n: "01", title: "Add your transactions", desc: "Log income and expenses, or start instantly with realistic demo data." },
  { n: "02", title: "See it computed live", desc: "Balances, budgets, health score and charts recalculate the moment data changes." },
  { n: "03", title: "Ask and act", desc: "Query your money in plain English and get answers grounded in your own numbers." },
];

export default function Landing() {
  const navigate = useNavigate();
  const { loginDemo } = useAuth();
  const toast = useToast();
  const reduce = useReducedMotion();
  const [demoLoading, setDemoLoading] = useState(false);

  async function handleDemo() {
    setDemoLoading(true);
    try {
      await loginDemo();
      toast.success("Welcome to the demo", "Exploring FinPilot AI with sample data.");
      navigate("/dashboard");
    } catch (err) {
      toast.error(
        "Demo unavailable",
        err instanceof Error ? err.message : "Seed the database to enable demo mode.",
      );
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="aurora left-[-15%] top-[-10%] h-[500px] w-[500px] bg-brand-blue/25" />
        <div className="aurora right-[-15%] top-[5%] h-[460px] w-[460px] bg-brand-violet/20" />
        <div className="aurora bottom-[-15%] left-[30%] h-[420px] w-[420px] bg-brand-cyan/15" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>

      {/* Nav */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 lg:px-8">
        <Logo size={32} withWordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild className="hidden sm:inline-flex">
            <Link to="/login">Log in</Link>
          </Button>
          <Button variant="gradient" asChild>
            <Link to="/register">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto w-full max-w-7xl px-5 pb-16 pt-10 lg:px-8 lg:pt-20">
        <div className="relative">
          {CHIPS.map((c) => (
            <FloatingChip key={c.label} chip={c} />
          ))}

          <motion.div
            className="relative z-10 mx-auto max-w-3xl text-center"
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/50 px-4 py-1.5 text-sm text-muted-foreground backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-primary" />
              Intelligent Personal Finance Controller
            </div>
            <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Your Money.
              <br />
              Your <span className="text-gradient">Intelligence.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
              FinPilot AI transforms your financial data into intelligent insights, forecasts, and
              personalized decisions.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button variant="gradient" size="lg" asChild>
                <Link to="/register">
                  Start Managing Money <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" onClick={handleDemo} loading={demoLoading}>
                {!demoLoading && <Play className="h-4 w-4" />} Explore Demo
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              No credit card required · Instant demo with sample Indian financial data
            </p>
          </motion.div>
        </div>

        {/* Dashboard preview */}
        <motion.div
          className="relative z-10 mx-auto mt-14 max-w-5xl"
          initial={reduce ? false : { opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <DashboardPreview />
        </motion.div>
      </section>

      {/* Features */}
      <section className="mx-auto w-full max-w-7xl px-5 py-16 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Everything you need to pilot your finances
          </h2>
          <p className="mt-4 text-muted-foreground">
            A complete toolkit — analytics, budgeting, forecasting and an AI assistant — all grounded
            in your own data.
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: (i % 3) * 0.08 }}
              className="glass group rounded-2xl p-6 transition-all hover:border-primary/30 hover:shadow-glow"
            >
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform group-hover:scale-110">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-7xl px-5 py-16 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative">
              <span className="font-display text-5xl font-bold text-primary/20">{s.n}</span>
              <h3 className="mt-2 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Security / trust */}
      <section className="mx-auto w-full max-w-7xl px-5 py-8 lg:px-8">
        <div className="glass flex flex-col items-center gap-4 rounded-3xl p-8 text-center sm:p-12">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 text-success">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Your data stays yours
          </h2>
          <p className="max-w-xl text-muted-foreground">
            Passwords are hashed, every API route is authenticated, and each account's transactions,
            budgets and AI conversations are strictly isolated from other users.
          </p>
          <Button variant="gradient" size="lg" asChild className="mt-2">
            <Link to="/register">
              Create your account <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-7xl px-5 py-10 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-8 sm:flex-row">
          <Logo size={26} withWordmark />
          <p className="text-sm text-muted-foreground">
            Turn your money data into smarter financial decisions.
          </p>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} FinPilot AI</p>
        </div>
      </footer>
    </div>
  );
}

// Static, non-interactive visual mock of the product for the hero.
// Clearly decorative — the real dashboard is behind auth.
function DashboardPreview() {
  return (
    <div className="glass-strong overflow-hidden rounded-3xl border border-white/10 p-4 shadow-card sm:p-6">
      <div className="flex items-center gap-2 pb-4">
        <span className="h-3 w-3 rounded-full bg-destructive/70" />
        <span className="h-3 w-3 rounded-full bg-warning/70" />
        <span className="h-3 w-3 rounded-full bg-success/70" />
        <span className="ml-3 text-xs text-muted-foreground">finpilot.ai / dashboard</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Balance", value: "₹42,500", accent: "from-brand-blue/20" },
          { label: "This Month Saved", value: "₹42,500", accent: "from-brand-violet/20" },
          { label: "Health Score", value: "78/100", accent: "from-brand-cyan/20" },
        ].map((c) => (
          <div
            key={c.label}
            className={cn("rounded-2xl border border-border/60 bg-gradient-to-br to-transparent p-4", c.accent)}
          >
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular">{c.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:col-span-2">
          <p className="mb-3 text-sm font-medium">Spending overview</p>
          <div className="flex h-32 items-end gap-2">
            {[40, 65, 45, 80, 55, 70, 60, 90, 48, 72, 58, 84].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t bg-gradient-to-t from-brand-blue/40 to-brand-violet/60"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card/40 p-4">
          <p className="mb-3 flex items-center gap-1.5 text-sm font-medium">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> AI Insight
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Your dining expenses rose 24% this month. Reducing them by 20% could save ~₹1,200 next
            month.
          </p>
        </div>
      </div>
    </div>
  );
}
