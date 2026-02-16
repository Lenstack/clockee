import { type ReactNode } from "react";
import { InfiniteScrollObserver } from "@/components/infinite-scroll-observer";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleAlert } from "lucide-react";

interface InfiniteScrollContainerProps<T> {
  data: T[] | undefined;
  isLoading: boolean;
  isError: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  renderItem: (item: T, index: number) => ReactNode;
  renderEmpty?: () => ReactNode;
  renderError?: () => ReactNode;
  renderSkeleton?: () => ReactNode;
  skeletonCount?: number;
  className?: string;
  itemClassName?: string;
}

export function InfiniteScrollContainer<T>({
  data,
  isLoading,
  isError,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  renderItem,
  renderEmpty,
  renderError,
  renderSkeleton,
  skeletonCount = 10,
  className,
  itemClassName,
}: InfiniteScrollContainerProps<T>) {
  if (isLoading) {
    return (
      <div className={className}>
        {renderSkeleton
          ? Array.from({ length: skeletonCount }).map((_, i) => (
              <div key={i}>{renderSkeleton()}</div>
            ))
          : Array.from({ length: skeletonCount }).map((_, i) => (
              <div key={i} className={itemClassName}>
                <Skeleton className="h-20 w-full" />
              </div>
            ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className={className}>
        {renderError ? (
          renderError()
        ) : (
          <div className="flex items-center gap-2 p-4 text-destructive">
            <CircleAlert className="h-4 w-4" />
            <span>Error loading data. Please try again later.</span>
          </div>
        )}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={className}>
        {renderEmpty ? (
          renderEmpty()
        ) : (
          <div className="p-4 text-center text-muted-foreground">
            No data available.
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={className}>
        {data.map((item, index) => (
          <div key={index} className={itemClassName}>
            {renderItem(item, index)}
          </div>
        ))}
      </div>
      <InfiniteScrollObserver
        onLoadMore={fetchNextPage}
        hasMore={hasNextPage}
        isLoading={isFetchingNextPage}
      />
    </>
  );
}
