import { UserDropdown } from "@/components/custom/user-dropdown";
import { useStore } from "@nanostores/react";
import { $user } from "@/stores/auth.store";

export const HeaderContainer = () => {
  const user = useStore($user);
  return (
    <header className="py-8 border-b">
      <UserDropdown
        user={{ name: user.name, email: user.email, image: user.image }}
        menuItems={[
          {
            label: "My orgs",
            value: "organizations",
          },
          {
            label: "Create org",
            value: "create",
          },
          {
            label: "Settings",
            value: "settings",
          },
        ]}
        showSignOut
        onSignOut={() => {}}
      />
    </header>
  );
};
