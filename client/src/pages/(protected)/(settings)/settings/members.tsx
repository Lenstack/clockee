import { MembersPageSkeleton, MembersPageError } from "@/skeletons";
import { useGetMembers } from "@/hooks/use-members";

export const MembersPage = () => {
  const { isLoading, isError } = useGetMembers();

  if (isLoading) {
    return <MembersPageSkeleton />;
  }

  if (isError) {
    return <MembersPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Members content will be implemented */}
    </div>
  );
};
