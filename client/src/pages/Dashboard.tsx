import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import {
  LayoutGrid,
  Check,
  RotateCcw,
  Plus,
  Eye,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { api } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { greeting } from "../lib/utils";
import type { DashboardDTO, WidgetLayout } from "../types";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { ErrorState } from "../components/shared/states";
import { PageTransition } from "../components/shared/PageTransition";
import { SortableWidget } from "../components/dashboard/SortableWidget";
import { WIDGET_REGISTRY, WidgetReveal } from "../components/dashboard/widgets";

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Skeleton className="h-64 md:col-span-2 xl:col-span-2" />
      <Skeleton className="h-64 xl:col-span-1" />
      <Skeleton className="h-64 xl:col-span-1" />
      <Skeleton className="h-56 xl:col-span-1" />
      <Skeleton className="h-56 xl:col-span-1" />
      <Skeleton className="h-72 md:col-span-2 xl:col-span-2" />
      <Skeleton className="h-72 md:col-span-2 xl:col-span-2" />
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const { data, loading, error, refetch, setData } = useAsync<DashboardDTO>(
    (signal) => api.raw<DashboardDTO>("/dashboard", { signal }),
    [],
  );

  const [layout, setLayout] = useState<WidgetLayout[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync local layout whenever fresh dashboard data arrives.
  useEffect(() => {
    if (data?.layout) setLayout(data.layout);
  }, [data?.layout]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const visible = useMemo(() => layout.filter((w) => !w.hidden), [layout]);
  const hidden = useMemo(() => layout.filter((w) => w.hidden), [layout]);
  const visibleIds = useMemo(() => visible.map((w) => w.id), [visible]);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setLayout((prev) => {
      const oldIndex = prev.findIndex((w) => w.id === active.id);
      const newIndex = prev.findIndex((w) => w.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }

  function toggleHide(id: string) {
    setLayout((prev) => prev.map((w) => (w.id === id ? { ...w, hidden: !w.hidden } : w)));
  }

  function toggleSpan(id: string) {
    setLayout((prev) =>
      prev.map((w) => (w.id === id ? { ...w, span: w.span === 2 ? 1 : 2 } : w)),
    );
  }

  async function persist(next: WidgetLayout[]) {
    setSaving(true);
    try {
      const saved = await api.account.saveLayout(next);
      setLayout(saved);
      setData((prev) => (prev ? { ...prev, layout: saved } : prev));
    } catch {
      toastError("Couldn't save layout", "Your changes may not persist. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDone() {
    setEditing(false);
    await persist(layout);
    success("Dashboard saved", "Your layout preference is stored.");
  }

  async function handleReset() {
    setSaving(true);
    try {
      const def = await api.account.resetLayout();
      setLayout(def);
      setData((prev) => (prev ? { ...prev, layout: def } : prev));
      success("Layout reset", "Back to the default arrangement.");
    } catch {
      toastError("Couldn't reset layout");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {greeting()}, {user?.name?.split(" ")[0] ?? "there"} <span className="align-middle">👋</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Here's how your money is doing today.
              {user?.isDemo && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                  <Sparkles className="h-3 w-3" /> Demo data
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!editing && (
              <Button asChild variant="outline" size="sm">
                <Link to="/transactions">
                  <Plus className="h-4 w-4" /> New transaction
                </Link>
              </Button>
            )}
            {editing ? (
              <>
                <Button variant="ghost" size="sm" onClick={handleReset} loading={saving}>
                  <RotateCcw className="h-4 w-4" /> Reset
                </Button>
                <Button variant="gradient" size="sm" onClick={handleDone} loading={saving}>
                  <Check className="h-4 w-4" /> Done
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)} disabled={loading || !!error}>
                <LayoutGrid className="h-4 w-4" /> Edit dashboard
              </Button>
            )}
          </div>
        </div>

        {/* Anomaly banner */}
        {!editing && data && data.anomaliesCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
            <p className="flex-1 text-sm">
              We detected{" "}
              <strong className="font-semibold">
                {data.anomaliesCount} unusual {data.anomaliesCount === 1 ? "transaction" : "transactions"}
              </strong>{" "}
              in your recent spending.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link to="/insights">Review</Link>
            </Button>
          </motion.div>
        )}

        {/* Edit-mode hint */}
        <AnimatePresence>
          {editing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Edit mode.</span> Drag the grip handle to
                reorder, use the resize control to widen a card, or hide widgets you don't need. Changes
                save when you press <span className="font-medium text-foreground">Done</span>.
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Grid */}
        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                {visible.map((w) => {
                  const meta = WIDGET_REGISTRY[w.id];
                  if (!meta) return null;
                  const Render = meta.render;
                  return (
                    <SortableWidget
                      key={w.id}
                      id={w.id}
                      span={w.span}
                      editing={editing}
                      resizable={meta.resizable}
                      onToggleHide={toggleHide}
                      onToggleSpan={toggleSpan}
                    >
                      <WidgetReveal>
                        <Render data={data} />
                      </WidgetReveal>
                    </SortableWidget>
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        ) : null}

        {/* Hidden widgets tray (edit mode) */}
        <AnimatePresence>
          {editing && hidden.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="rounded-2xl border border-dashed border-border p-4"
            >
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Hidden widgets
              </p>
              <div className="flex flex-wrap gap-2">
                {hidden.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleHide(w.id)}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {WIDGET_REGISTRY[w.id]?.title ?? w.id}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
}
