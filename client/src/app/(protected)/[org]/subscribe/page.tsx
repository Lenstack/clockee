import { AppHeader } from "@/components/app-header";
import { Pricing } from "@/containers/pricing";

export default async function Subscribe({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <AppHeader />
      <Pricing />
    </div>
  );
}
