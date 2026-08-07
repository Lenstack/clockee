import { WaitlistPageSkeleton, WaitlistPageError } from "@/skeletons";

export const WaitlistPage = () => {
  const isLoading = true;
  const isError = false;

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
