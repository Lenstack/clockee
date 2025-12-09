export default function ConversationsPage() {
  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* Left panel — 20% on md+ */}
      <div className="py-32 border-b md:border-b-0 md:border-r bg-background/50 p-4 md:basis-1/5">
        <h1>Conversations List</h1>
      </div>

      {/* Right panel — 80% on md+ */}
      <div className="py-32 p-4 md:basis-4/5">
        <h1>Conversation Details</h1>
      </div>
    </div>
  );
}
