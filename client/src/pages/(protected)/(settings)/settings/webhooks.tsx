import { WebhooksPageSkeleton, WebhooksPageError } from "@/skeletons";
import { useWebhooks } from "@/hooks/use-webhooks";

export const WebhooksPage = () => {
  const { isLoading, isError } = useWebhooks();

  if (isLoading) {
    return <WebhooksPageSkeleton />;
  }

  if (isError) {
    return <WebhooksPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Webhooks content will be implemented */}
    </div>
  );
};
