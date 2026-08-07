import { ReviewsPageSkeleton, ReviewsPageError } from "@/skeletons";

export const ReviewsPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <ReviewsPageSkeleton />;
  }

  if (isError) {
    return <ReviewsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Reviews content will be implemented */}
    </div>
  );
};
