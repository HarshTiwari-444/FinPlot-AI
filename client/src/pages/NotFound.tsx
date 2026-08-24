import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "../components/ui/button";
import { Logo } from "../components/shared/Logo";

export default function NotFound() {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-6">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="aurora left-1/2 top-1/3 h-[400px] w-[400px] -translate-x-1/2 bg-brand-blue/20" />
      </div>
      <div className="flex flex-col items-center text-center">
        <Logo size={40} withWordmark />
        <div className="mt-10 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Compass className="h-8 w-8" />
        </div>
        <h1 className="mt-6 font-display text-6xl font-extrabold tracking-tight">404</h1>
        <p className="mt-3 max-w-sm text-muted-foreground">
          This page drifted off course. Let's get you back to familiar territory.
        </p>
        <div className="mt-8 flex gap-3">
          <Button variant="gradient" asChild>
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/">Back home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
