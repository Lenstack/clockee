import { type RouteObject } from "react-router";
import NotFoundPage from "@/pages/(not-found)/not-found";

export const notFoundRoute: RouteObject = {
  path: "*",
  element: <NotFoundPage />,
};
