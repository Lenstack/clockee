import { useEffect, useRef, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfiniteScrollObserverProps {
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
  className?: string;
  loaderClassName?: string;
  threshold?: number;
  rootMargin?: string;
}

export const InfiniteScrollObserver = ({
  onLoadMore,
  hasMore,
  isLoading,
  className,
  loaderClassName,
  threshold = 0.1,
  rootMargin = "0px",
}: InfiniteScrollObserverProps) => {
  const observerTarget = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const isMounted = useRef(true);

  const handleIntersect = useCallback(() => {
    if (!hasMore || isLoading || !isMounted.current) return;
    onLoadMore();
  }, [onLoadMore, hasMore, isLoading]);

  useEffect(() => {
    isMounted.current = true;

    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleIntersect();
        }
      },
      {
        threshold,
        rootMargin,
      },
    );

    observerRef.current = observer;

    const target = observerTarget.current;
    if (target) {
      observer.observe(target);
    }

    return () => {
      isMounted.current = false;
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, [handleIntersect, threshold, rootMargin]);

  if (!hasMore && !isLoading) {
    return null;
  }

  return (
    <div
      ref={observerTarget}
      className={cn("flex justify-center py-4 min-h-10", className)}
      aria-live="polite"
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
