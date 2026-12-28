import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";
import { AuthPage } from "@/components/auth-page";
import { FormError, TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { api, send } from "@/lib/api";

export function Component() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { state } = useLocation();
  const login = useMutation({
    mutationFn: (form: FormData) =>
      send(
        api.POST("/auth/login", {
          body: { email: String(form.get("email")), password: String(form.get("password")) },
        }),
      ),
    onSuccess: (me) => {
      queryClient.setQueryData(["me"], me);
      navigate(typeof state?.from === "string" ? state.from : "/admin", { replace: true });
    },
  });

  return (
    <AuthPage title="Back to work, then">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate(new FormData(event.currentTarget));
        }}
      >
        <TextField name="email" type="email" label="Email" autoComplete="username" error={login.error} />
        <TextField
          name="password"
          type="password"
          label="Password"
          autoComplete="current-password"
          error={login.error}
        />
        <FormError error={login.error} />
        <Button disabled={login.isPending}>Log in</Button>
      </form>
      <Link to="/admin/forgot-password" className="underline underline-offset-4">
        Forgot your password?
      </Link>
    </AuthPage>
  );
}
