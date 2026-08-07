import { SettingsPageSkeleton, SettingsPageError } from "@/skeletons";
import { useSettings } from "@/hooks/use-settings";

export const SettingsPage = () => {
  const { isLoading, isError } = useSettings();

  if (isLoading) {
    return <SettingsPageSkeleton />;
  }

  if (isError) {
    return <SettingsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Settings content will be implemented */}
    </div>
  );
};
