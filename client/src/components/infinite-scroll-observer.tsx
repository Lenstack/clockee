// components/ui/infinite-scroll-observer.tsx
import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfiniteScrollObserverProps {
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
  className?: string;
  loaderClassName?: string;
  threshold?: number;
}

export const InfiniteScrollObserver = ({
  onLoadMore,
  hasMore,
  isLoading,
  className,
  loaderClassName,
  threshold = 0.1,
}: InfiniteScrollObserverProps) => {
  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading) {
          onLoadMore();
        }
      },
      { threshold },
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [onLoadMore, hasMore, isLoading, threshold]);

  return (
    <div
      ref={observerTarget}
      className={cn("flex justify-center py-4", className)}
    >
      {isLoading && (
        <Loader2
          className={cn(
            "h-6 w-6 animate-spin text-muted-foreground",
            loaderClassName,
          )}
        />
      )}
    </div>
  );
};
