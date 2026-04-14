import { UserDropdown } from "@/components/custom/user-dropdown";

export const HeaderContainer = () => {
  return (
    <header className="py-8 border-b">
      <UserDropdown
        user={{ name: "", email: "" }}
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
