export default async function Settings({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Settings</h1>
    </div>
  );
}
