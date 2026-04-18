import { WaitlistPageSkeleton, WaitlistPageError } from "@/skeletons";
import { useWaitlist } from "@/hooks/use-waitlist";

export const WaitlistPage = () => {
  const { isLoading, isError } = useWaitlist();

  if (isLoading) {
    return <WaitlistPageSkeleton />;
  }

  if (isError) {
    return <WaitlistPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Waitlist content will be implemented */}
    </div>
  );
};
