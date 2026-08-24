import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { Settings, User, LogOut, Sparkles } from "lucide-react";
import { NAV_ITEMS } from "../../lib/nav";
import { useAuth } from "../../context/AuthContext";
import { Logo } from "../shared/Logo";
import { Badge } from "../ui/badge";
import { cn } from "../../lib/utils";

interface SidebarProps {
  /** Called after any nav action — used to close the mobile drawer. */
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const { user, aiEnabled, logout } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
      isActive
        ? "bg-primary/10 text-foreground"
        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
    );

  return (
    <div className="flex h-full flex-col gap-2 p-4">
      <div className="flex items-center justify-between px-2 py-3">
        <NavLink to="/dashboard" onClick={onNavigate} className="focus-ring rounded-lg">
          <Logo size={30} withWordmark />
        </NavLink>
      </div>

      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} onClick={onNavigate} className={linkClass}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 -z-10 rounded-xl bg-primary/10 ring-1 ring-primary/20"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <item.icon
                  className={cn(
                    "h-[18px] w-[18px] transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {item.emoji && <span className="text-sm">{item.emoji}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* AI status pill */}
      <div className="px-1 pb-1">
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5">
          <Sparkles className={cn("h-4 w-4", aiEnabled ? "text-primary" : "text-muted-foreground")} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">AI Engine</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {aiEnabled ? "LLM connected" : "Deterministic mode"}
            </p>
          </div>
          <Badge variant={aiEnabled ? "success" : "secondary"} className="text-[10px]">
            {aiEnabled ? "Live" : "Local"}
          </Badge>
        </div>
      </div>

      <div className="space-y-1 border-t border-border/60 pt-2">
        <NavLink to="/profile" onClick={onNavigate} className={linkClass}>
          <User className="h-[18px] w-[18px]" />
          <span className="flex-1">Profile</span>
          {user?.isDemo && (
            <Badge variant="warning" className="text-[10px]">
              Demo
            </Badge>
          )}
        </NavLink>
        <NavLink to="/settings" onClick={onNavigate} className={linkClass}>
          <Settings className="h-[18px] w-[18px]" />
          <span className="flex-1">Settings</span>
        </NavLink>
        <button
          onClick={() => {
            onNavigate?.();
            logout();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-[18px] w-[18px]" />
          Log out
        </button>
      </div>
    </div>
  );
}
