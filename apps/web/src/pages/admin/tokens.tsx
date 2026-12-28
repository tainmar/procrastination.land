import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SelectField, TextField } from "@/components/field";
import { formatDate, Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ApiError, api, type Scope, send } from "@/lib/api";

const SCOPES: Record<Scope, string> = {
  "links:read": "See links and categories, and the counts",
  "links:write": "Add, edit, queue and publish them",
  "links:delete": "Delete them",
  "newsletter:read": "Preview the newsletter",
  "newsletter:send": "Send it to everyone",
  "subscribers:read": "See subscribers' addresses",
  "subscribers:delete": "Erase subscribers",
};

export function Component() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "tokens"] });
  const tokens = useQuery({
    queryKey: ["admin", "tokens"],
    queryFn: () => send(api.GET("/api/admin/tokens")),
  });
  const create = useMutation({
    mutationFn: (form: FormData) =>
      send(
        api.POST("/api/admin/tokens", {
          body: {
            name: String(form.get("name")),
            scopes: form.getAll("scopes") as Scope[],
            expires_in_days: Number(form.get("expires_in_days")) || null,
          },
        }),
      ),
    onSuccess: refresh,
  });
  const issued = create.data?.plain_text;
  const command = `claude mcp add --transport http procrastination ${window.location.origin}/api/mcp --header "Authorization: Bearer ${issued}"`;

  return (
    <div className="grid gap-10">
      <section className="grid gap-6">
        <h1 className="text-3xl">Tokens</h1>
        <p>
          A token lets an agent such as Claude Code run the site for you over MCP, within the limits you tick.
        </p>
        {issued ? (
          <div className="brick grid gap-4 bg-mint p-5">
            <p className="font-bold">
              Copy this now. We only keep a hash, so nobody can show it to you again.
            </p>
            <pre className="border-[3px] border-ink bg-white p-3 text-sm break-all whitespace-pre-wrap">
              {command}
            </pre>
            <div className="flex flex-wrap gap-4">
              <Button
                variant="outline"
                onClick={() =>
                  navigator.clipboard.writeText(command).then(
                    () => toast.success("Copied."),
                    () => toast.error("Your browser said no. Select it and copy it by hand."),
                  )
                }
              >
                Copy the command
              </Button>
              <Button variant="link" onClick={() => create.reset()}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form
            noValidate
            className="grid gap-5 border-[3px] border-ink p-5"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate(new FormData(event.currentTarget));
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="name" label="What it's for" placeholder="Claude Code" error={create.error} />
              <SelectField name="expires_in_days" label="Expires" defaultValue="90" error={create.error}>
                <option value="30">In 30 days</option>
                <option value="90">In 90 days</option>
                <option value="365">In a year</option>
                <option value="">Never</option>
              </SelectField>
            </div>
            <fieldset className="grid gap-3">
              <legend className="mb-3 text-sm font-bold">What it may do</legend>
              {Object.entries(SCOPES).map(([scope, label]) => (
                <Label key={scope} className="font-normal">
                  <Checkbox
                    name="scopes"
                    value={scope}
                    defaultChecked={scope === "links:read" || scope === "links:write"}
                  />
                  {label}
                </Label>
              ))}
              {create.error instanceof ApiError && create.error.fields.scopes && (
                <p role="alert" className="text-sm font-bold text-destructive">
                  Tick at least one.
                </p>
              )}
            </fieldset>
            <FormError error={create.error} />
            <Button disabled={create.isPending} className="justify-self-start">
              Create a token
            </Button>
          </form>
        )}
      </section>
      <section className="grid gap-4">
        <h2 className="text-2xl">In use</h2>
        <Loaded query={tokens}>
          {(tokens) =>
            tokens.length === 0 ? (
              <p>None yet.</p>
            ) : (
              <ul className="grid gap-4">
                {tokens.map((token) => (
                  <li
                    key={token.id}
                    className="flex flex-wrap items-start justify-between gap-3 border-[3px] border-ink p-4"
                  >
                    <div className="grid gap-1">
                      <strong className="text-lg">{token.name}</strong>
                      <p className="font-mono text-sm">{token.scopes.join(", ")}</p>
                      <p className="text-sm text-muted-foreground">
                        {token.last_used_at ? `Last used ${formatDate(token.last_used_at)}` : "Never used"} ·{" "}
                        {token.expires_at ? `expires ${formatDate(token.expires_at)}` : "never expires"}
                      </p>
                    </div>
                    <ConfirmButton
                      size="sm"
                      variant="secondary"
                      title={`Revoke ${token.name}?`}
                      description="Whatever uses it stops working right away."
                      action="Revoke it"
                      onConfirm={() =>
                        send(
                          api.DELETE("/api/admin/tokens/{id}", { params: { path: { id: token.id } } }),
                        ).then(refresh)
                      }
                    >
                      Revoke
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}
