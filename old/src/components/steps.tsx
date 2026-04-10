"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

/* -----------------------------------------------------------------------------
 * Steps Context
 * ---------------------------------------------------------------------------*/

interface StepsContextValue {
  currentStep: number;
  totalSteps: number;
  orientation: "horizontal" | "vertical";
  variant: "default" | "outline" | "ghost";
  size: "sm" | "default" | "lg";
}

const StepsContext = React.createContext<StepsContextValue | null>(null);

function useStepsContext() {
  const context = React.useContext(StepsContext);
  if (!context) {
    throw new Error("Step components must be used within a Steps component");
  }
  return context;
}

/* -----------------------------------------------------------------------------
 * Steps Root
 * ---------------------------------------------------------------------------*/

const stepsVariants = cva("flex", {
  variants: {
    orientation: {
      horizontal: "flex-row items-start",
      vertical: "flex-col",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
  },
});

interface StepsProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof stepsVariants> {
  currentStep?: number;
  variant?: "default" | "outline" | "ghost";
  orientation?: "horizontal" | "vertical";
  size?: "sm" | "default" | "lg";
  children: React.ReactNode;
}

function Steps({
  currentStep = 0,
  orientation = "horizontal",
  variant = "default",
  size = "default",
  className,
  children,
  ...props
}: StepsProps) {
  const totalSteps = React.Children.count(children);

  return (
    <StepsContext.Provider
      value={{ currentStep, totalSteps, orientation, variant, size }}
    >
      <div className={cn(stepsVariants({ orientation }), className)} {...props}>
        {React.Children.map(children, (child, index) => {
          if (React.isValidElement<StepProps>(child)) {
            return React.cloneElement(child, {
              stepIndex: index,
            });
          }
          return child;
        })}
      </div>
    </StepsContext.Provider>
  );
}

/* -----------------------------------------------------------------------------
 * Step Item
 * ---------------------------------------------------------------------------*/

const stepIndicatorVariants = cva(
  "relative z-10 flex items-center justify-center rounded-full border-2 font-medium transition-all",
  {
    variants: {
      variant: {
        default: "",
        outline: "",
        ghost: "border-transparent",
      },
      size: {
        sm: "size-7 text-xs",
        default: "size-9 text-sm",
        lg: "size-11 text-base",
      },
      status: {
        complete: "",
        current: "",
        upcoming: "",
      },
    },
    compoundVariants: [
      // Default variant
      {
        variant: "default",
        status: "complete",
        className: "border-primary bg-primary text-primary-foreground",
      },
      {
        variant: "default",
        status: "current",
        className: "border-primary bg-primary text-primary-foreground",
      },
      {
        variant: "default",
        status: "upcoming",
        className:
          "border-muted-foreground/30 bg-background text-muted-foreground",
      },
      // Outline variant
      {
        variant: "outline",
        status: "complete",
        className: "border-primary bg-background text-primary",
      },
      {
        variant: "outline",
        status: "current",
        className: "border-primary bg-primary/10 text-primary",
      },
      {
        variant: "outline",
        status: "upcoming",
        className:
          "border-muted-foreground/30 bg-background text-muted-foreground",
      },
      // Ghost variant
      {
        variant: "ghost",
        status: "complete",
        className: "bg-primary/15 text-primary",
      },
      {
        variant: "ghost",
        status: "current",
        className: "bg-primary text-primary-foreground",
      },
      {
        variant: "ghost",
        status: "upcoming",
        className: "bg-muted text-muted-foreground",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
      status: "upcoming",
    },
  },
);

const stepConnectorVariants = cva("transition-colors", {
  variants: {
    orientation: {
      horizontal: "h-0.5 flex-1",
      vertical: "w-0.5 flex-1 min-h-8",
    },
    status: {
      complete: "bg-primary",
      upcoming: "bg-muted-foreground/30",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
    status: "upcoming",
  },
});

interface StepProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  stepIndex?: number;
  isOptional?: boolean;
}

function Step({
  title,
  description,
  icon,
  stepIndex = 0,
  isOptional,
  className,
  children,
  ...props
}: StepProps) {
  const { currentStep, totalSteps, orientation, variant, size } =
    useStepsContext();

  const status =
    stepIndex < currentStep
      ? "complete"
      : stepIndex === currentStep
        ? "current"
        : "upcoming";

  const isLastStep = stepIndex === totalSteps - 1;

  const iconSizes = {
    sm: "size-3.5",
    default: "size-4",
    lg: "size-5",
  };

  return (
    <div
      className={cn(
        "group flex",
        orientation === "horizontal" ? "flex-1 flex-col" : "flex-row gap-4",
        className,
      )}
      {...props}
    >
      {/* Step indicator and connector */}
      <div
        className={cn(
          "flex items-center",
          orientation === "horizontal" ? "flex-row" : "flex-col",
        )}
      >
        {/* Indicator */}
        <div className={cn(stepIndicatorVariants({ variant, size, status }))}>
          {status === "complete" ? (
            icon || <Check className={iconSizes[size]} />
          ) : icon ? (
            icon
          ) : (
            <span>{stepIndex + 1}</span>
          )}
        </div>

        {/* Connector */}
        {!isLastStep && (
          <div
            className={cn(
              stepConnectorVariants({
                orientation,
                status: status === "complete" ? "complete" : "upcoming",
              }),
              orientation === "horizontal" ? "mx-2" : "my-2",
            )}
          />
        )}
      </div>

      {/* Content */}
      <div
        className={cn(
          "flex flex-col",
          orientation === "horizontal" ? "mt-2" : "pb-8 last:pb-0",
        )}
      >
        {title && (
          <span
            className={cn(
              "font-medium leading-none",
              size === "sm" && "text-sm",
              size === "default" && "text-sm",
              size === "lg" && "text-base",
              status === "upcoming" && "text-muted-foreground",
            )}
          >
            {title}
            {isOptional && (
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                (Optional)
              </span>
            )}
          </span>
        )}
        {description && (
          <span
            className={cn(
              "mt-1 text-muted-foreground",
              size === "sm" && "text-xs",
              size === "default" && "text-xs",
              size === "lg" && "text-sm",
            )}
          >
            {description}
          </span>
        )}
        {children && <div className="mt-4">{children}</div>}
      </div>
    </div>
  );
}

/* -----------------------------------------------------------------------------
 * Step Content (for expandable step content)
 * ---------------------------------------------------------------------------*/

interface StepContentProps extends React.HTMLAttributes<HTMLDivElement> {
  stepIndex: number;
  children: React.ReactNode;
}

function StepContent({
  stepIndex,
  className,
  children,
  ...props
}: StepContentProps) {
  const { currentStep } = useStepsContext();

  if (stepIndex !== currentStep) {
    return null;
  }

  return (
    <div
      className={cn("animate-in fade-in-0 slide-in-from-bottom-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

/* -----------------------------------------------------------------------------
 * Step Actions (navigation buttons container)
 * ---------------------------------------------------------------------------*/

interface StepActionsProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

function StepActions({ className, children, ...props }: StepActionsProps) {
  return (
    <div className={cn("mt-6 flex items-center gap-3", className)} {...props}>
      {children}
    </div>
  );
}

export { Steps, Step, StepContent, StepActions };
export type { StepsProps, StepProps, StepContentProps, StepActionsProps };
