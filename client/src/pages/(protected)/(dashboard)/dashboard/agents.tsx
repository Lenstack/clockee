import { AgentsPageSkeleton, AgentsPageError } from "@/skeletons";
import { useAgents } from "@/hooks/use-agents";

export const AgentsPage = () => {
  const { data, isLoading, isError } = useAgents();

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
