import { PUBLIC_ROUTES } from "@/constants/routes";
import { Link } from "react-router";

export const AppLogo = () => {
  return (
    <Link
      to={PUBLIC_ROUTES.HOME}
      className="text-xl font-semibold text-foreground"
    >
      <span className="text-xl font-semibold tracking-tight">Clockee</span>
    </Link>
  );
};
