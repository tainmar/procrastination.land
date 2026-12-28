import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { AuthPage } from "@/components/auth-page";
import { FormError, TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { api, send } from "@/lib/api";

export function Component() {
  const request = useMutation({
    mutationFn: (form: FormData) =>
      send(api.POST("/auth/forgot-password", { body: { email: String(form.get("email")) } })),
  });

  return (
    <AuthPage title="Forgot your password">
      {request.isSuccess ? (
        <p role="status">
          If that address belongs to an admin, a link is on its way. It works once, for 60 minutes. No
          procrastinating.
        </p>
      ) : (
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            request.mutate(new FormData(event.currentTarget));
          }}
        >
          <TextField name="email" type="email" label="Email" autoComplete="username" error={request.error} />
          <FormError error={request.error} />
          <Button disabled={request.isPending}>Email me a link</Button>
        </form>
      )}
      <Link to="/admin/login" className="underline underline-offset-4">
        Back to log in
      </Link>
    </AuthPage>
  );
}
