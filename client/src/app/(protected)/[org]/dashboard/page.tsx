export default async function Dashboard({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Dashboard</h1>
    </div>
  );
}
