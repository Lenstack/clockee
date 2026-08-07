import { RouterProvider } from "react-router";
import { AppProviders } from "@/config/providers-wrapper";
import { router } from "@/routes";

export const App = () => {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
};
