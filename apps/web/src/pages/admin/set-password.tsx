import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";
import { AuthPage } from "@/components/auth-page";
import { FormError, TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { ApiError, api, send } from "@/lib/api";

export function Component() {
  const secret = new URLSearchParams(useLocation().hash.slice(1));
  const token = secret.get("token") ?? "";
  const email = secret.get("email") ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const save = useMutation({
    mutationFn: (form: FormData) =>
      send(
        api.POST("/auth/set-password", { body: { token, email, password: String(form.get("password")) } }),
      ),
    onSuccess: (me) => {
      queryClient.setQueryData(["me"], me);
      navigate("/admin", { replace: true });
    },
  });
  const linkIsDead =
    save.error instanceof ApiError && Boolean(save.error.fields.email ?? save.error.fields.token);

  return (
    <AuthPage title="Choose a password">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <TextField
          name="password"
          type="password"
          label={`New password for ${email}`}
          autoComplete="new-password"
          hint="At least 12 characters."
          error={save.error}
        />
        <FormError error={save.error} />
        {linkIsDead && (
          <p role="alert" className="font-bold text-destructive">
            This link has expired or was already used.{" "}
            <Link to="/admin/forgot-password" className="underline underline-offset-4">
              Get a new one
            </Link>
          </p>
        )}
        <Button disabled={save.isPending}>Save and log in</Button>
      </form>
    </AuthPage>
  );
}
