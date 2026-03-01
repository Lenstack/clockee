import { type ReactNode } from "react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

type CustomSheetProps = {
  trigger?: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  contentClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function CustomSheet({
  trigger,
  title,
  description,
  children,
  footer,
  side = "right",
  contentClassName,
  open,
  onOpenChange,
}: CustomSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent
        side={side}
        className={`flex flex-col w-full sm:max-w-md ${contentClassName ?? ""}`}
      >
        <SheetHeader>
          <div className="mb-3 h-1 w-16 rounded-full bg-primary" />
          <SheetTitle className="text-xl font-semibold">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>

        <ScrollArea className="h-[calc(90vh-10rem)] px-4">
          {children}
        </ScrollArea>

        {footer && <SheetFooter>{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}
