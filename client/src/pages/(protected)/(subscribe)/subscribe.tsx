import { AppPricing } from "@/components/app-pricing";
import { useSession } from "@/contexts/session-context";
import { useGetPlans } from "@/hooks/use-plans";

export const SubscribePage = () => {
  const { data } = useGetPlans();
  const { session } = useSession();
  const subscription = {
    organizationId:
      session?.organizations.find((org) => org.is_current)?.id || "",
    seats: 1,
    successUrl: "http://localhost:5173/acme/sucess",
    cancelUrl: "http://localhost:5173/acme/cancel",
  };
  return (
    <div className="flex flex-col gap-4">
      <AppPricing plans={data?.plans ?? []} subscription={subscription} />
    </div>
  );
};
