import {
  AccountSecurityPageSkeleton,
  AccountSecurityPageError,
} from "@/skeletons";
import { useAccountSecurity } from "@/hooks/use-account-security";

export const AccountSecurityPage = () => {
  const { isLoading, isError } = useAccountSecurity();

  if (isLoading) {
    return <AccountSecurityPageSkeleton />;
  }

  if (isError) {
    return <AccountSecurityPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Security content will be implemented */}
    </div>
  );
};
