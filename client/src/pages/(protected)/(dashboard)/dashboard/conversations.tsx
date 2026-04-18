import { ConversationsPageSkeleton, ConversationsPageError } from "@/skeletons";

export const ConversationsPage = () => {
  const isLoading = true;
  const isError = false;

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
