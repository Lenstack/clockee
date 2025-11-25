export default async function BookPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Book</h1>
    </div>
  );
}
