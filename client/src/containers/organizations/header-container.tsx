import { UserDropdown } from "@/components/custom/user-dropdown";
import { useMe, useSignOut } from "@/hooks/use-auth";
import { ORGANIZATIONS_ROUTES, PRIVATE_ROUTES } from "@/constants/routes";

export const HeaderContainer = () => {
  const { data: meData } = useMe();
  const user = meData?.user;
  const { mutate: signOut } = useSignOut();

  return (
    <header className="border-b flex justify-end p-4">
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
        ]}
        onSignOut={signOut}
      />
    </header>
  );
};
