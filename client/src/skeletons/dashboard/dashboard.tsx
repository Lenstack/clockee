import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

export function DashboardPageSkeleton() {
  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="py-2 space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>

        <Skeleton className="h-10 w-40 rounded-md" />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {/* Standard Cards */}
        {Array.from({ length: 4 }).map((_, i) => (
          <DashboardMetricCardSkeleton key={i} />
        ))}

        {/* Wide Card */}
        <DashboardMetricCardSkeleton className="md:col-span-2" />

        {/* Remaining Cards */}
        {Array.from({ length: 6 }).map((_, i) => (
          <DashboardMetricCardSkeleton key={`bottom-${i}`} />
        ))}
      </div>
    </div>
  );
}

function DashboardMetricCardSkeleton({
  className = "",
}: {
  className?: string;
}) {
  return (
    <Card className={`flex flex-col shadow-none ${className}`}>
      <CardHeader className="items-center pb-0 space-y-2">
        <Skeleton className="h-5 w-44 max-w-full" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </CardHeader>

      <CardContent className="flex-1 pb-0 pt-6">
        {/* Fake chart area */}
        <div className="h-60 w-full rounded-xl border p-4 flex items-end gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={i}
              className="flex-1 rounded-md"
              style={{
                height: `${30 + ((i * 17) % 70)}%`,
              }}
            />
          ))}
        </div>
      </CardContent>

      <CardFooter className="flex-col items-start gap-2 text-sm pt-6">
        <div className="flex items-center gap-2 w-full">
          <Skeleton className="h-4 w-56 max-w-full" />
          <Skeleton className="h-4 w-4 rounded-full shrink-0" />
        </div>
        <Skeleton className="h-4 w-64 max-w-full" />
      </CardFooter>
    </Card>
  );
}
