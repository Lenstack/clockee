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
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-40 rounded-md" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="flex flex-col shadow-none">
            <CardHeader className="items-center pb-0 space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="flex-1 pb-0">
              <Skeleton className="h-60 w-full" />
            </CardContent>
            <CardFooter className="flex-col gap-2 text-sm">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card
            key={i}
            className={`flex flex-col shadow-none ${i === 0 ? "md:col-span-2" : ""}`}
          >
            <CardHeader className="items-center pb-0 space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent className="flex-1 pb-0">
              <Skeleton className="h-60 w-full" />
            </CardContent>
            <CardFooter className="flex-col gap-2 text-sm">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
