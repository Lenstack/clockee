import { UserDropdown } from "@/components/custom/user-dropdown";

export const HeaderContainer = () => {
  return (
    <header className="py-8 border-b">
      <UserDropdown />
    </header>
  );
};
