import {
  AccountPreferencesPageSkeleton,
  AccountPreferencesPageError,
} from "@/skeletons";
import { useAccountPreferences } from "@/hooks/use-account-preferences";

export const AccountPreferencesPage = () => {
  const { isLoading, isError } = useAccountPreferences();

  if (isLoading) {
    return <AccountPreferencesPageSkeleton />;
  }

  if (isError) {
    return <AccountPreferencesPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Preferences content will be implemented */}
    </div>
  );
};
