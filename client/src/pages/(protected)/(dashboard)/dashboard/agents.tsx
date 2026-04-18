import { AgentsPageSkeleton, AgentsPageError } from "@/skeletons";

export const AgentsPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <AgentsPageSkeleton />;
  }

  if (isError) {
    return <AgentsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Agents content will be implemented */}
    </div>
  );
};
