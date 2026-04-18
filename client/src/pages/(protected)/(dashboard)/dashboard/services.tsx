import { ServicesPageSkeleton, ServicesPageError } from "@/skeletons";
import { useServices } from "@/hooks/use-services";

export const ServicesPage = () => {
  const { isLoading, isError } = useServices();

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
