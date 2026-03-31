import { AppPricing, type PricingPlan } from "@/components/app-pricing";
import { PRIVATE_ROUTES } from "@/constants/routes";
import { useSession } from "@/contexts/session-context";
import type { entities } from "@/generated/client";
import { useGetPlans } from "@/hooks/use-plans";
import { useCreateSubscription } from "@/hooks/use-subscribe";
import { useParams } from "react-router";

const mapBackendPlanToPricingPlan = (plan: entities.Plan) => {
  const features = Array.isArray(plan.Features) ? plan.Features : [];

  const formatFeature = (f: any) => {
    const label = f.feature_key.replace(/_/g, " ");

    if (f.value_type === "boolean") {
      return f.bool_value ? label : null;
    }

    if (f.value_type === "int") {
      return `${f.int_value} ${label}`;
    }

    return null;
  };

  return {
    id: plan.Id,
    name: plan.Name,
    price: {
      monthly: plan.Interval === "month" ? plan.Price : 0,
      yearly: plan.Interval === "year" ? plan.Price : 0,
    },
    description: plan.Description || "",
    features: features
      .map((f: any) => {
        const text = formatFeature(f);
        return text ? { text } : null;
      })
      .filter(Boolean),
    trial: {
      enabled: plan.FreeTrialDays > 0,
      days: plan.FreeTrialDays,
    },
    isPopular: plan.IsPopular,
  };
};

export const SubscribePage = () => {
  const { currentOrganizationId } = useSession();
  const { data, isLoading } = useGetPlans();
  const { org } = useParams();
  const createSubscription = useCreateSubscription(currentOrganizationId || "");

  const handleSubscribe = (planId: string) => {
    if (!currentOrganizationId) return;

    createSubscription.mutate({
      plan_id: planId,
      seats: 1,
      success_url: `${window.location.origin}/${org}${PRIVATE_ROUTES.DASHBOARD}`,
      cancel_url: `${window.location.origin}/${org}${PRIVATE_ROUTES.SUBSCRIBE}`,
    });
  };

  if (!currentOrganizationId) return null;

  const pricingPlans: PricingPlan[] =
    data?.plans?.map(mapBackendPlanToPricingPlan) || [];

  return (
    <div className="flex flex-col gap-4">
      <AppPricing
        plans={isLoading ? undefined : pricingPlans}
        onSubscribe={handleSubscribe}
      />
    </div>
  );
};
