import { createApi } from "@/lib/client";

export default async function PollsPage() {
  const api = createApi();
  const meetingPollsRes = await api.scheduling.GetMeetingPolls({});
  return (
    <div>
      <h1>Polls</h1>
    </div>
  );
}
