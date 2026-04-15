import { UserDropdown } from "@/components/custom/user-dropdown";
import { useStore } from "@nanostores/react";
import { $user } from "@/stores/auth.store";
import { ORGANIZATIONS_ROUTES, PRIVATE_ROUTES } from "@/constants/routes";
import { useSignOut } from "@/hooks/use-auth";

export const HeaderContainer = () => {
  const user = useStore($user);
  const { mutate: signOut } = useSignOut();

  return (
    <header className="py-8 border-b">
      <UserDropdown
        user={{ name: user.name, email: user.email, image: user.image }}
        menuItems={[
          {
            label: "My orgs",
            value: "organizations",
            href: PRIVATE_ROUTES.ORGANIZATIONS,
          },
          {
            label: "Create org",
            value: "create",
            href: ORGANIZATIONS_ROUTES.CREATE,
          },
          {
            label: "Settings",
            value: "settings",
            href: PRIVATE_ROUTES.SETTINGS,
          },
        ]}
        showSignOut
        onSignOut={() => signOut}
      />
    </header>
  );
};
