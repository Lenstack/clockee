export default async function Landing({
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
