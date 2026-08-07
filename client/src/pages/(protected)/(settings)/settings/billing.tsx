import { BillingPageSkeleton, BillingPageError } from "@/skeletons";
import { useBilling } from "@/hooks/use-billing";

export const BillingPage = () => {
  const { isLoading, isError } = useBilling();

  if (isLoading) {
    return <BillingPageSkeleton />;
  }

  if (isError) {
    return <BillingPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Billing content will be implemented */}
    </div>
  );
};
