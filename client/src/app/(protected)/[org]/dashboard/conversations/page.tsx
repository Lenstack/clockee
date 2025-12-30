import { Conversations } from "@/containers/conversations/conversations";

export default function ConversationsPage() {
  return (
    <div className="h-full flex flex-col md:flex-row">
      <Conversations />
    </div>
  );
}
