import { AppPricing } from "@/components/app-pricing";
import { useSession } from "@/contexts/session-context";
import { useGetPlans } from "@/hooks/use-plans";
import { useParams } from "react-router";

export const SubscribePage = () => {
  const { org } = useParams();
  const { data } = useGetPlans();
  const { session } = useSession();
  const organizationId =
    session?.organizations.find((sorg) => sorg.slug === org && sorg.is_current)
      ?.id ?? "";

  const subscription = {
    seats: 1,
    successUrl: "http://localhost:5173/acme/subscribe-success",
    cancelUrl: "http://localhost:5173/acme/subscribe-cancel",
  };
  return (
    <div className="flex flex-col gap-4">
      <AppPricing
        organizationId={organizationId}
        plans={data?.plans ?? []}
        subscription={subscription}
      />
    </div>
  );
};
