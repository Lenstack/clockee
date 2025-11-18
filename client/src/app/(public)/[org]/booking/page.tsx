export default async function OrgBooking({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return (
    <div>
      <h1>{org} Booking</h1>
    </div>
  );
}
