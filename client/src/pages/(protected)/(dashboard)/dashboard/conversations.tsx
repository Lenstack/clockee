import { ConversationsPageSkeleton, ConversationsPageError } from "@/skeletons";
import { useConversations } from "@/hooks/use-conversations";

export const ConversationsPage = () => {
  const {  isLoading, isError } = useConversations();

  if (isLoading) {
    return <ConversationsPageSkeleton />;
  }

  if (isError) {
    return <ConversationsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Conversations content will be implemented */}
    </div>
  );
};
