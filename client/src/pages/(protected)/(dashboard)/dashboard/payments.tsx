import { PaymentsPageSkeleton, PaymentsPageError } from "@/skeletons";

export const PaymentsPage = () => {
  const isLoading = true;
  const isError = false;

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
