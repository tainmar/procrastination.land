import { createBrowserRouter } from "react-router";
import { Home } from "./pages/home";
import { Confirm, Unsubscribe } from "./pages/newsletter";
import { Broken, NotFound } from "./pages/not-found";

export const router = createBrowserRouter([
  {
    ErrorBoundary: Broken,
    children: [
      { path: "/", Component: Home },
      { path: "/newsletter/confirm/:token", Component: Confirm },
      { path: "/newsletter/unsubscribe/:token", Component: Unsubscribe },
      // Visitors never download the admin.
      {
        path: "/admin",
        HydrateFallback: () => null,
        lazy: () => import("./pages/admin/layout"),
        children: [
          { index: true, lazy: () => import("./pages/admin/links") },
          { path: "links", lazy: () => import("./pages/admin/links") },
          { path: "categories", lazy: () => import("./pages/admin/categories") },
          { path: "newsletter", lazy: () => import("./pages/admin/newsletter") },
          { path: "subscribers", lazy: () => import("./pages/admin/subscribers") },
          { path: "tokens", lazy: () => import("./pages/admin/tokens") },
          { path: "audit", lazy: () => import("./pages/admin/audit") },
        ],
      },
      { path: "/admin/login", lazy: () => import("./pages/admin/login") },
      { path: "/admin/forgot-password", lazy: () => import("./pages/admin/forgot-password") },
      { path: "/admin/set-password", lazy: () => import("./pages/admin/set-password") },
      { path: "*", Component: NotFound },
    ],
  },
]);
