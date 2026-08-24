import { useState } from "react";
import { Link } from "react-router-dom";
import { Sun, Moon, Monitor, RotateCcw, LayoutDashboard, Check } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { cn } from "../lib/utils";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Switch } from "../components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { PageTransition } from "../components/shared/PageTransition";

const CURRENCIES = [
  { code: "INR", label: "₹ Indian Rupee (INR)" },
  { code: "USD", label: "$ US Dollar (USD)" },
  { code: "EUR", label: "€ Euro (EUR)" },
  { code: "GBP", label: "£ British Pound (GBP)" },
  { code: "JPY", label: "¥ Japanese Yen (JPY)" },
];

const THEMES: { value: "light" | "dark" | "system"; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

// Section wrapper.
function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="mb-4">
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="space-y-1">{children}</div>
    </Card>
  );
}

// A single labelled control row.
function Row({ title, description, control }: { title: string; description?: string; control: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border/50 py-3.5 first:border-t-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export default function Settings() {
  const { user, setUser, aiEnabled } = useAuth();
  const { mode, setMode } = useTheme();
  const { success, error: toastError } = useToast();
  const [resetting, setResetting] = useState(false);

  if (!user) return null;

  // Optimistic settings patch: update context immediately, persist, revert on failure.
  async function patch(partial: Record<string, unknown>) {
    const prev = user!;
    setUser({ ...prev, ...partial });
    try {
      const updated = await api.account.updateSettings(partial);
      setUser(updated);
    } catch (err) {
      setUser(prev);
      toastError("Couldn't save", err instanceof ApiError ? err.message : "Please try again.");
    }
  }

  function setTheme(next: "light" | "dark" | "system") {
    setMode(next); // instant visual + localStorage
    void patch({ theme: next }); // persist server-side
  }

  async function resetDashboard() {
    setResetting(true);
    try {
      await api.account.resetLayout();
      success("Dashboard layout reset", "Your widgets are back to the default arrangement.");
    } catch {
      toastError("Couldn't reset", "Please try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Personalize FinPilot to work the way you do.</p>
        </div>

        {/* Appearance */}
        <Section title="Appearance" description="Choose how FinPilot looks.">
          <Row
            title="Theme"
            description="Applies instantly and syncs to your account."
            control={
              <div className="inline-flex gap-1 rounded-xl border border-border bg-background/40 p-1">
                {THEMES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setTheme(t.value)}
                    className={cn(
                      "focus-ring flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                      mode === t.value
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <t.icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                ))}
              </div>
            }
          />
          <Row
            title="Currency"
            description="Used across dashboards, charts and reports."
            control={
              <Select value={user.currency} onValueChange={(v) => void patch({ currency: v })}>
                <SelectTrigger className="w-[210px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </Section>

        {/* Notifications */}
        <Section title="Notifications" description="Choose which alerts FinPilot surfaces.">
          <Row
            title="Budget alerts"
            description="Warn me as I approach or exceed a budget."
            control={
              <Switch
                checked={user.notifyBudgetAlerts}
                onCheckedChange={(v) => void patch({ notifyBudgetAlerts: v })}
              />
            }
          />
          <Row
            title="Anomaly alerts"
            description="Flag unusually large or atypical transactions."
            control={
              <Switch
                checked={user.notifyAnomalies}
                onCheckedChange={(v) => void patch({ notifyAnomalies: v })}
              />
            }
          />
        </Section>

        {/* AI */}
        <Section title="AI preferences" description="Control FinPilot's smart features.">
          <Row
            title="Auto-categorize transactions"
            description={
              aiEnabled
                ? "Suggest a category from the description as you type."
                : "Suggests categories using built-in rules (add an AI key for smarter suggestions)."
            }
            control={
              <Switch
                checked={user.aiAutoCategorize}
                onCheckedChange={(v) => void patch({ aiAutoCategorize: v })}
              />
            }
          />
          <Row
            title="AI assistant"
            description="Status of the connected language model."
            control={
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                  aiEnabled ? "bg-success/15 text-success" : "bg-muted text-muted-foreground",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", aiEnabled ? "bg-success" : "bg-muted-foreground")} />
                {aiEnabled ? "Connected" : "Fallback mode"}
              </span>
            }
          />
        </Section>

        {/* Dashboard */}
        <Section title="Dashboard" description="Manage your widget layout.">
          <Row
            title="Customize widgets"
            description="Drag, hide, resize and reorder cards on your dashboard."
            control={
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard">
                  <LayoutDashboard className="h-4 w-4" /> Open dashboard
                </Link>
              </Button>
            }
          />
          <Row
            title="Reset layout"
            description="Restore the default widget arrangement."
            control={
              <Button variant="ghost" size="sm" onClick={resetDashboard} loading={resetting}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
            }
          />
        </Section>

        <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-muted-foreground">
          <Check className="h-3.5 w-3.5 text-success" /> Changes save automatically.
        </p>
      </div>
    </PageTransition>
  );
}
