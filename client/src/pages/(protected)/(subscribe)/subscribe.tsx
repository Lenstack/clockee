import { AppPricing } from "@/components/app-pricing";
import { useGetPlans } from "@/hooks/use-plans";

export const SubscribePage = () => {
  const { data } = useGetPlans();
  return (
    <div className="flex flex-col gap-4">
      <AppPricing plans={data?.plans ?? []} />
    </div>
  );
};
