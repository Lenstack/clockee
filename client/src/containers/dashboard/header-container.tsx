import { UserDropdown } from "@/components/custom/user-dropdown";
import { useStore } from "@nanostores/react";
import { $user } from "@/stores/auth.store";
import { ORGANIZATIONS_ROUTES, PRIVATE_ROUTES } from "@/constants/routes";
import { SidebarTrigger } from "@/components/ui/sidebar";

export const HeaderContainer = () => {
  const user = useStore($user);
  const userName = user?.name || "User";
  const userEmail = user?.email || "";
  const userImage = user?.image || undefined;

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1" />
      <div className="flex-1" />
      <UserDropdown
        user={{ name: userName, email: userEmail, image: userImage }}
        menuItems={[
          {
            label: "Organizations",
            value: "organizations",
            href: PRIVATE_ROUTES.ORGANIZATIONS,
          },
          {
            label: "Create Organization",
            value: "create",
            href: ORGANIZATIONS_ROUTES.CREATE,
          },
          {
            label: "Settings",
            value: "settings",
            href: PRIVATE_ROUTES.SETTINGS,
          },
        ]}
        onSignOut={() => {
          // Sign out is now handled in sidebar
          // This is kept for backwards compatibility but not used
        }}
      />
    </header>
  );
};
