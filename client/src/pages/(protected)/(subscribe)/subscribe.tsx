import { AppPricing, type PricingPlan } from "@/components/app-pricing";
import { PRIVATE_ROUTES } from "@/constants/routes";
import { useSession } from "@/contexts/session-context";
import type { entities } from "@/generated/client";
import { useGetPlans } from "@/hooks/use-plans";
import { useCreateSubscription } from "@/hooks/use-subscribe";
import { useParams } from "react-router";

const formatFeature = (f: any): string | null => {
  if (!f?.feature_key) return null;
  const label = f.feature_key.replace(/_/g, " ");
  if (f.value_type === "boolean") return f.bool_value ? label : null;
  if (f.value_type === "int") {
    const val = f.int_value === -1 ? "Unlimited" : f.int_value;
    return `${val} ${label}`;
  }
  return null;
};

const groupPlansByProduct = (plans: entities.Plan[]): PricingPlan[] => {
  const map = new Map<
    string,
    Partial<PricingPlan> & { monthlyId: string; yearlyId: string }
  >();

  for (const plan of plans) {
    const key = plan.ProductId;
    const existing = map.get(key);

    const features = Array.isArray(plan.Features) ? plan.Features : [];
    const mappedFeatures = features
      .map((f: any) => {
        const text = formatFeature(f);
        return text ? { text } : null;
      })
      .filter(Boolean) as { text: string }[];

    if (!existing) {
      map.set(key, {
        id: plan.Id,
        monthlyId: plan.Interval === "month" ? plan.Id : "",
        yearlyId: plan.Interval === "year" ? plan.Id : "",
        name: plan.Name,
        description: plan.Description || "",
        price: {
          monthly: plan.Interval === "month" ? plan.Price : 0,
          yearly: plan.Interval === "year" ? plan.Price : 0,
        },
        features: mappedFeatures,
        trial: {
          enabled: plan.FreeTrialDays > 0,
          days: plan.FreeTrialDays,
        },
        isPopular: plan.IsPopular,
      });
    } else {
      // Merge the other interval into the existing entry
      if (plan.Interval === "month") {
        existing.monthlyId = plan.Id;
        existing.price!.monthly = plan.Price;
        if (!existing.features?.length) existing.features = mappedFeatures;
      } else if (plan.Interval === "year") {
        existing.yearlyId = plan.Id;
        existing.price!.yearly = plan.Price;
      }
    }
  }

  return Array.from(map.values()) as PricingPlan[];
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

  const pricingPlans: PricingPlan[] = data?.plans
    ? groupPlansByProduct(data.plans)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <AppPricing
        plans={isLoading ? undefined : pricingPlans}
        onSubscribe={handleSubscribe}
      />
    </div>
  );
};
