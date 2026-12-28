import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, TextField } from "@/components/field";
import { formatDate, Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Schemas, send } from "@/lib/api";

const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;

export function Component() {
  const preview = useQuery({
    queryKey: ["admin", "newsletter", "preview"],
    queryFn: () => send(api.GET("/api/admin/newsletter/preview")),
  });
  const history = useQuery({
    queryKey: ["admin", "newsletter", "history"],
    queryFn: () => send(api.GET("/api/admin/newsletter/issues")),
  });

  return (
    <div className="grid gap-10">
      <section className="grid gap-6">
        <h1 className="text-3xl">Newsletter</h1>
        <p>
          The first two complete links in the queue go out by themselves every Friday at 11:59 in Paris, and
          join the site at the same time.
        </p>
        <Loaded query={preview}>{(preview) => <Next preview={preview} />}</Loaded>
      </section>
      <section className="grid gap-4">
        <h2 className="text-2xl">Already sent</h2>
        <Loaded query={history}>
          {(issues) =>
            issues.length === 0 ? (
              <p>Nothing yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Links</TableHead>
                    <TableHead>Sent to</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issues.map((issue) => (
                    <TableRow key={issue.id}>
                      <TableCell>{formatDate(issue.issue_date)}</TableCell>
                      <TableCell>{issue.links.join(", ")}</TableCell>
                      <TableCell>{issue.sent_at ? people(issue.recipients) : "On its way"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}

function Next({ preview }: { preview: Schemas["Preview"] }) {
  const queryClient = useQueryClient();
  const test = useMutation({
    mutationFn: (form: FormData) =>
      send(api.POST("/api/admin/newsletter/test", { body: { email: String(form.get("email")) } })),
    onSuccess: () => toast.success("The test is on its way."),
  });

  return (
    <div className="grid gap-6">
      {!preview.ready && (
        <p className="border-[3px] border-ink bg-pink p-4 font-bold">
          It needs two complete links and has {preview.links.length}.
          {preview.incomplete > 0 && ` ${preview.incomplete} more in the queue lack details.`}{" "}
          <Link to="/admin/links?status=queued" className="underline underline-offset-4">
            Go to the queue
          </Link>
        </p>
      )}
      {preview.links.length > 0 && (
        <>
          <p>
            Next up: <strong>{preview.subject}</strong>, to {people(preview.recipients)}.
          </p>
          <iframe
            title="The next newsletter"
            srcDoc={preview.html}
            sandbox=""
            className="h-[32rem] w-full max-w-2xl border-[3px] border-ink"
          />
          <div className="flex flex-wrap items-end gap-4">
            <form
              noValidate
              className="flex flex-wrap items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                test.mutate(new FormData(event.currentTarget));
              }}
            >
              <TextField
                name="email"
                type="email"
                label="Send a test to"
                autoComplete="email"
                error={test.error}
              />
              <Button variant="outline" disabled={test.isPending}>
                Send test
              </Button>
            </form>
            {preview.ready && (
              <ConfirmButton
                title="Send it now?"
                description={`${people(preview.recipients)} get this email right away, and both links go on the site. There is no taking it back.`}
                action={`Send to ${people(preview.recipients)}`}
                onConfirm={async () => {
                  await send(
                    api.POST("/api/admin/newsletter/issues", { body: { confirm: preview.confirm } }),
                  );
                  queryClient.invalidateQueries({ queryKey: ["admin"] });
                  queryClient.invalidateQueries({ queryKey: ["links"] });
                  toast.success("Off it goes.");
                }}
              >
                Send it now
              </ConfirmButton>
            )}
          </div>
          <FormError error={test.error} />
        </>
      )}
    </div>
  );
}
