import { AppPricing } from "@/components/app-pricing";
import { useSession } from "@/contexts/session-context";

export const SubscribePage = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const handleSubscribe = () => {};

  return (
    <div className="flex flex-col gap-4">
      <AppPricing onSubscribe={handleSubscribe} />
    </div>
  );
};
