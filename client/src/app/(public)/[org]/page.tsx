export default async function OrgLanding({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Landing</h1>
    </div>
  );
}
