/**
 * Confirm Dialog
 *
 * Reusable confirmation dialog component.
 * Phase 1: Placeholder implementation - uses shadcn AlertDialog
 *
 * TODO: Add variant support for different confirmation types
 */

import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  /** Trigger element to open the dialog */
  trigger: ReactNode;
  /** Dialog title */
  title: string;
  /** Dialog description */
  description?: ReactNode;
  /** Icon to display (optional) */
  icon?: ReactNode;
  /** Confirm button text */
  confirmText?: string;
  /** Cancel button text */
  cancelText?: string;
  /** Callback when confirmed */
  onConfirm: () => void;
  /** Destructive variant (red) */
  destructive?: boolean;
  /** Size: sm or default */
  size?: "sm" | "default";
  /** Custom className */
  className?: string;
}

export function ConfirmDialog({
  trigger,
  title,
  description,
  icon,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  destructive = false,
  size = "sm",
  className,
}: ConfirmDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger>{trigger}</AlertDialogTrigger>
      <AlertDialogContent size={size} className={className}>
        <AlertDialogHeader>
          {icon && (
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded",
                destructive
                  ? "bg-destructive/10 text-destructive dark:bg-destructive/20"
                  : "bg-primary/10 text-primary dark:bg-primary/20",
              )}
            >
              {icon}
            </div>
          )}
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel variant="outline">{cancelText}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {confirmText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
