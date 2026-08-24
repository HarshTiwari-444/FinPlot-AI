import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Wallet,
  Sparkles,
  TrendingUp,
  Bot,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Optional emoji shown next to the label (e.g. Ask My Money 🤖). */
  emoji?: string;
}

/** Primary sidebar navigation. Order matches the demo flow in the brief. */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Transactions", to: "/transactions", icon: ArrowLeftRight },
  { label: "Analytics", to: "/analytics", icon: PieChart },
  { label: "Budgets", to: "/budgets", icon: Wallet },
  { label: "Insights", to: "/insights", icon: Sparkles },
  { label: "Forecast", to: "/forecast", icon: TrendingUp },
  { label: "Ask My Money", to: "/ask", icon: Bot, emoji: "🤖" },
];
