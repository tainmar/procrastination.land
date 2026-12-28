import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { ApiError, api, send } from "@/lib/api";

const PAGES = [
  ["links", "Links"],
  ["categories", "Categories"],
  ["newsletter", "Newsletter"],
  ["subscribers", "Subscribers"],
  ["tokens", "Tokens"],
  ["audit", "Log"],
] as const;

export function Component() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const me = useQuery({ queryKey: ["me"], queryFn: () => send(api.GET("/api/admin/me")) });
  const logout = useMutation({
    mutationFn: () => send(api.POST("/auth/logout")),
    onSuccess: () => {
      queryClient.clear();
      navigate("/admin/login");
    },
  });

  if (me.error instanceof ApiError && me.error.status === 401) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return (
    <div className="min-h-dvh">
      <title>Admin · ProcrastiNation</title>
      <header className="border-b-[3px] border-ink bg-mint px-5 pt-4 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <Wordmark />
          <Button variant="link" disabled={logout.isPending} onClick={() => logout.mutate()}>
            Log out
          </Button>
        </div>
        <nav aria-label="Admin" className="-mb-[3px] flex gap-1 overflow-x-auto pt-3">
          {PAGES.map(([path, label]) => (
            <NavLink
              key={path}
              to={`/admin/${path}`}
              className={({ isActive }) =>
                `border-[3px] px-4 py-2 font-bold ${
                  isActive || (path === "links" && location.pathname === "/admin")
                    ? "border-ink border-b-white bg-white"
                    : "border-transparent hover:underline"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <Loaded query={me}>{() => <Outlet />}</Loaded>
      </main>
    </div>
  );
}
