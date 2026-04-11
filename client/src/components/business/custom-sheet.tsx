/**
 * Custom Sheet Component
 *
 * Enhanced reusable sheet (slide-out panel) component with size variants,
 * custom animations, and flexible configuration options.
 *
 * @example
 * // Basic usage
 * <CustomSheet
 *   trigger={<Button>Open Sheet</Button>}
 *   title="Settings"
 *   description="Manage your settings"
 * >
 *   <SheetContent />
 * </CustomSheet>
 *
 * @example
 * // With footer and custom size
 * <CustomSheet
 *   trigger={<Button>Open</Button>}
 *   title="Create Service"
 *   size="lg"
 *   footer={<Button>Save</Button>}
 * >
 *   <ServiceForm />
 * </CustomSheet>
 */

import { type ReactNode, useEffect, useRef } from "react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

// ============================================================================
// Types & Interfaces
// ============================================================================

/** Sheet size variants */
type SheetSize = "xs" | "sm" | "md" | "lg" | "xl" | "full";

/** Sheet side positions */
type SheetSide = "top" | "bottom" | "left" | "right";

/** Preset configurations for common sheet sizes */
const SHEET_SIZE_PRESETS: Record<SheetSize, string> = {
  xs: "sm:max-w-xs", // Extra small: 320px
  sm: "sm:max-w-sm", // Small: 384px
  md: "sm:max-w-md", // Medium: 448px (default)
  lg: "sm:max-w-lg", // Large: 512px
  xl: "sm:max-w-xl", // Extra large: 576px
  full: "sm:max-w-[90vw] w-full", // Full width (mobile), 90vw (desktop)
};

export interface CustomSheetProps {
  /** Trigger element to open the sheet (optional if controlled) */
  trigger?: ReactNode;

  /** Sheet title (required) */
  title: string;

  /** Sheet description/subtitle */
  description?: string;

  /** Sheet content */
  children: ReactNode;

  /** Optional footer content (actions, buttons) */
  footer?: ReactNode;

  /** Side to slide from (default: right) */
  side?: SheetSide;

  /** Sheet size variant (default: md) */
  size?: SheetSize;

  /** Custom className for the sheet content */
  contentClassName?: string;

  /** Custom className for the entire component */
  className?: string;

  /** Controlled open state (uncontrolled if not provided) */
  open?: boolean;

  /** Open state change handler */
  onOpenChange?: (open: boolean) => void;

  /** Show close button in header (default: true) */
  showCloseButton?: boolean;

  /** Close on escape key (default: true) */
  closeOnEscape?: boolean;

  /** Close on overlay click (default: true) */
  closeOnOverlayClick?: boolean;

  /** Prevent outside interaction when open (default: false) */
  preventOutsideInteraction?: boolean;

  /** Custom header content (replaces title/description) */
  customHeader?: ReactNode;

  /** Loading state (shows spinner) */
  isLoading?: boolean;

  /** Disabled state (prevents opening) */
  disabled?: boolean;
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * CustomSheet Component
 *
 * A flexible, feature-rich sheet component for slide-out panels.
 * Built on top of shadcn/ui Sheet with enhanced props and presets.
 */
export function CustomSheet({
  // Content
  trigger,
  title,
  description,
  children,
  footer,
  customHeader,

  // Configuration
  side = "right",
  size = "md",
  showCloseButton = true,
  closeOnEscape = true,
  closeOnOverlayClick = true,
  preventOutsideInteraction = false,

  // State
  open,
  onOpenChange,
  isLoading = false,
  disabled = false,

  // Styling
  contentClassName,
  className,
}: CustomSheetProps) {
  // Determine if controlled or uncontrolled
  const isControlled = open !== undefined && onOpenChange !== undefined;

  // Keep latest prop values accessible inside the keydown listener
  const closeOnEscapeRef = useRef(closeOnEscape);
  const closeOnOverlayClickRef = useRef(closeOnOverlayClick);
  useEffect(() => {
    closeOnEscapeRef.current = closeOnEscape;
  }, [closeOnEscape]);
  useEffect(() => {
    closeOnOverlayClickRef.current = closeOnOverlayClick;
  }, [closeOnOverlayClick]);

  // Block Escape at the document level (capture phase) when closeOnEscape is false
  useEffect(() => {
    if (closeOnEscape) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !closeOnEscapeRef.current) {
        e.stopImmediatePropagation();
      }
    };

    document.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      document.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [closeOnEscape]);

  // Gate close attempts on closeOnOverlayClick / closeOnEscape
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !closeOnOverlayClickRef.current) return;
    onOpenChange?.(nextOpen);
  };

  return (
    <Sheet
      {...(isControlled
        ? { open, onOpenChange: handleOpenChange }
        : { onOpenChange: handleOpenChange })}
      modal={preventOutsideInteraction}
    >
      {/* Trigger */}
      {trigger && <SheetTrigger disabled={disabled}>{trigger}</SheetTrigger>}

      {/* Content */}
      <SheetContent
        side={side}
        showCloseButton={showCloseButton}
        className={cn(
          "flex flex-col",
          SHEET_SIZE_PRESETS[size],
          contentClassName,
        )}
      >
        {/* Header */}
        {customHeader ? (
          <div className="mb-4">{customHeader}</div>
        ) : (
          <SheetHeader className="mb-4">
            {/* Decorative separator */}
            <div className="mb-3 h-1 w-16 rounded-full bg-linear-to-r from-primary to-primary/60" />
            <SheetTitle className="text-xl font-semibold leading-tight">
              {title}
            </SheetTitle>
            {description && (
              <SheetDescription className="text-sm">
                {description}
              </SheetDescription>
            )}
          </SheetHeader>
        )}

        {/* Content with scroll */}
        <ScrollArea className={cn("flex-1", isLoading && "opacity-50")}>
          <div className={cn(!customHeader && "px-4 py-2")}>
            {isLoading ? <SheetLoadingSpinner /> : children}
          </div>
        </ScrollArea>

        {/* Footer */}
        {footer && (
          <SheetFooter className={cn(!customHeader && "px-4", className)}>
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ============================================================================
// Internal Components
// ============================================================================

/** Loading spinner for sheet content */
function SheetLoadingSpinner() {
  return (
    <div className="flex h-40 items-center justify-center">
      <div className="relative flex flex-col items-center gap-3">
        {/* Spinner */}
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}

// ============================================================================
// Sub-components for Advanced Usage
// ============================================================================

/**
 * CustomSheet.Trigger
 *
 * Direct access to SheetTrigger for custom implementations.
 */
interface SheetTriggerProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

CustomSheet.Trigger = function SheetTriggerComponent({
  children,
  className,
  onClick,
}: SheetTriggerProps) {
  return (
    <SheetTrigger onClick={onClick} className={className}>
      {children}
    </SheetTrigger>
  );
};

/**
 * CustomSheet.Close
 *
 * Direct access to SheetClose for custom close buttons.
 */
interface SheetCloseProps {
  children: ReactNode;
  className?: string;
  asChild?: boolean;
}

CustomSheet.Close = function SheetCloseComponent({
  children,
  className,
}: SheetCloseProps) {
  return <SheetClose className={className}>{children}</SheetClose>;
};

/**
 * CustomSheet.Section
 *
 * Pre-styled section component for organizing sheet content.
 */
interface SheetSectionProps {
  title?: string;
  children: ReactNode;
  className?: string;
  gap?: "sm" | "md" | "lg";
}

CustomSheet.Section = function SheetSection({
  title,
  children,
  className,
  gap = "md",
}: SheetSectionProps) {
  const gapClasses = {
    sm: "gap-2",
    md: "gap-4",
    lg: "gap-6",
  };

  return (
    <section className={cn("flex flex-col", gapClasses[gap], className)}>
      {title && (
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
      )}
      {children}
    </section>
  );
};

/**
 * CustomSheet.Actions
 *
 * Pre-styled action buttons container for footer.
 */
interface SheetActionsProps {
  children: ReactNode;
  className?: string;
  align?: "start" | "center" | "end" | "spread";
}

CustomSheet.Actions = function SheetActions({
  children,
  className,
  align = "end",
}: SheetActionsProps) {
  const alignClasses = {
    start: "justify-start",
    center: "justify-center",
    end: "justify-end",
    spread: "justify-between",
  };

  return (
    <div
      className={cn(
        "mt-4 flex w-full items-center gap-2",
        alignClasses[align],
        className,
      )}
    >
      {children}
    </div>
  );
};

// ============================================================================
// Exports
// ============================================================================

/**
 * Alternative export for destructured imports
 * @example
 * import { Sheet, SheetTrigger, SheetClose, SheetSection, SheetActions } from '@/components/business/custom-sheet';
 */

export default CustomSheet;
