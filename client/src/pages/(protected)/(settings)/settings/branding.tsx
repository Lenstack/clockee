import { BrandingPageSkeleton, BrandingPageError } from "@/skeletons";
import { useBranding } from "@/hooks/use-branding";

export const BrandingPage = () => {
  const { isLoading, isError } = useBranding();

  if (isLoading) {
    return <BrandingPageSkeleton />;
  }

  if (isError) {
    return <BrandingPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Branding content will be implemented */}
    </div>
  );
};
