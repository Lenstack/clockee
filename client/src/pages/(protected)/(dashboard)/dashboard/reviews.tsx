import { ReviewsPageSkeleton, ReviewsPageError } from "@/skeletons";
import { useReviews } from "@/hooks/use-reviews";

export const ReviewsPage = () => {
  const {  isLoading, isError } = useReviews();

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
