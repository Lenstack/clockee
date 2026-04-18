import { IntegrationsPageSkeleton, IntegrationsPageError } from "@/skeletons";
import { useIntegrations } from "@/hooks/use-integrations";

export const IntegrationsPage = () => {
  const { isLoading, isError } = useIntegrations();

  if (isLoading) {
    return <IntegrationsPageSkeleton />;
  }

  if (isError) {
    return <IntegrationsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Integrations content will be implemented */}
    </div>
  );
};
