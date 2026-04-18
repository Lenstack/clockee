import { ServicesPageSkeleton, ServicesPageError } from "@/skeletons";

export const ServicesPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <ServicesPageSkeleton />;
  }

  if (isError) {
    return <ServicesPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Services content will be implemented */}
    </div>
  );
};
