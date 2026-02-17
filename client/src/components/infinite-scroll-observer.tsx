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
  rootMargin = "0px 0px 300px 0px",
}: InfiniteScrollObserverProps) => {
  const observerTarget = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const hasMoreRef = useRef(hasMore);
  const isLoadingRef = useRef(isLoading);
  const onLoadMoreRef = useRef(onLoadMore);
  const isRequestPendingRef = useRef(false);

  useEffect(() => {
    hasMoreRef.current = hasMore;
    isLoadingRef.current = isLoading;
    onLoadMoreRef.current = onLoadMore;
  }, [hasMore, isLoading, onLoadMore]);

  useEffect(() => {
    if (!isLoading) {
      isRequestPendingRef.current = false;
    }
  }, [isLoading]);

  const handleIntersect = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const entry = entries[0];

      if (!entry?.isIntersecting) return;

      if (
        !hasMoreRef.current ||
        isLoadingRef.current ||
        isRequestPendingRef.current
      ) {
        return;
      }

      isRequestPendingRef.current = true;
      onLoadMoreRef.current();
    },
    [],
  );

  useEffect(() => {
    const target = observerTarget.current;
    if (!target) return;

    const observer = new IntersectionObserver(handleIntersect, {
      threshold,
      rootMargin,
    });

    observerRef.current = observer;
    observer.observe(target);

    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, [handleIntersect, threshold, rootMargin]);

  if (!hasMore && !isLoading) return null;

  return (
    <div
      ref={observerTarget}
      className={cn("flex justify-center py-6 min-h-15", className)}
      aria-live="polite"
    >
      {isLoading && (
        <Loader2
          className={cn(
            "h-7 w-7 animate-spin text-muted-foreground",
            loaderClassName,
          )}
        />
      )}
    </div>
  );
};
