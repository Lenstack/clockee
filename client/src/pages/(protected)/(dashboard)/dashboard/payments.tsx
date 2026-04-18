import { PaymentsPageSkeleton, PaymentsPageError } from "@/skeletons";
import { usePayments } from "@/hooks/use-payments";

export const PaymentsPage = () => {
  const {  isLoading, isError } = usePayments();

  if (isLoading) {
    return <PaymentsPageSkeleton />;
  }

  if (isError) {
    return <PaymentsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Payments content will be implemented */}
    </div>
  );
};
