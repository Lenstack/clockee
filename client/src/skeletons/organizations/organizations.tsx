import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";

export function OrganizationsPageSkeleton() {
  return (
    <div className="space-y-4 p-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <OrganizationCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

function OrganizationCardSkeleton() {
  return (
    <Card className="shadow-none cursor-pointer">
      <CardHeader className="space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-24" />
      </CardHeader>

      <CardFooter className="border-t pt-4">
        <Skeleton className="h-8 w-36 rounded-full" />
      </CardFooter>
    </Card>
  );
}
