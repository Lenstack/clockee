export default async function Onboarding({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Onboarding</h1>
    </div>
  );
}
