export default async function Subscribe({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Subscribe</h1>
    </div>
  );
}
