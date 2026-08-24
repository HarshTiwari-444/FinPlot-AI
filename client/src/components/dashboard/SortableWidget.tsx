import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, EyeOff, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "../../lib/utils";

interface SortableWidgetProps {
  id: string;
  span: number;
  editing: boolean;
  /** Whether this widget supports the 1↔2 column resize control. */
  resizable?: boolean;
  onToggleHide: (id: string) => void;
  onToggleSpan: (id: string) => void;
  children: React.ReactNode;
}

/**
 * Grid item wrapper that becomes draggable in Edit Dashboard mode. Uses dnd-kit
 * `useSortable` for pointer/keyboard reordering and exposes hide + resize
 * controls. Column span is applied responsively (1 col mobile, up to 2 wide).
 */
export function SortableWidget({
  id,
  span,
  editing,
  resizable = true,
  onToggleHide,
  onToggleSpan,
  children,
}: SortableWidgetProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !editing,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative min-w-0",
        // Column spans: full-width on mobile; span-2 widgets take both md cols
        // and two of the four xl cols.
        span === 2 ? "md:col-span-2 xl:col-span-2" : "xl:col-span-1",
        isDragging && "z-20",
      )}
    >
      {editing && (
        <div className="absolute -top-2.5 right-2 z-10 flex items-center gap-1">
          {resizable && (
            <button
              type="button"
              onClick={() => onToggleSpan(id)}
              className="focus-ring flex h-7 w-7 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-card transition-colors hover:text-foreground"
              title={span === 2 ? "Make narrow" : "Make wide"}
              aria-label={span === 2 ? "Make widget narrow" : "Make widget wide"}
            >
              {span === 2 ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleHide(id)}
            className="focus-ring flex h-7 w-7 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-card transition-colors hover:text-destructive"
            title="Hide widget"
            aria-label="Hide widget"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="focus-ring flex h-7 w-7 cursor-grab items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-card transition-colors hover:text-foreground active:cursor-grabbing"
            title="Drag to reorder"
            aria-label="Drag to reorder"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div
        className={cn(
          "h-full transition-shadow",
          editing &&
            "rounded-2xl ring-2 ring-primary/40 ring-offset-2 ring-offset-background",
          isDragging && "opacity-80 shadow-glow",
        )}
      >
        {children}
      </div>
    </div>
  );
}
