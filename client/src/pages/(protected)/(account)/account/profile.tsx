import {
  AccountProfilePageSkeleton,
  AccountProfilePageError,
} from "@/skeletons";
import { useAccountProfile } from "@/hooks/use-account-profile";

export const AccountProfilePage = () => {
  const { isLoading, isError } = useAccountProfile();

  if (isLoading) {
    return <AccountProfilePageSkeleton />;
  }

  if (isError) {
    return <AccountProfilePageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Profile content will be implemented */}
    </div>
  );
};
