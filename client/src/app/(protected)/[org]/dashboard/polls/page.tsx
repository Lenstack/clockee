import { createServerApi } from "@/lib/wrapper";

export default async function PollsPage() {
  const api = await createServerApi();
  const meetingPollsRes = await api.scheduling.GetMeetingPolls({});
  return (
    <div>
      <h1>Polls</h1>
    </div>
  );
}
