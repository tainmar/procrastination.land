import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SelectField, TextAreaField, TextField } from "@/components/field";
import { formatDate, Loaded, Pager } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type AdminLink, api, type LinkStatus, messageOf, send } from "@/lib/api";

const STATUSES: Record<LinkStatus, { label: string; empty: string }> = {
  suggested: { label: "Suggested", empty: "No suggestions waiting. Enjoy the silence." },
  queued: { label: "Queued", empty: "The queue is empty, so no newsletter goes out on Friday." },
  published: { label: "Published", empty: "Nothing on the site yet." },
  rejected: { label: "Turned down", empty: "You haven't turned anything down." },
};

const MISSING: Record<string, string> = { category_id: "category", minutes: "duration" };

export function Component() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDeferredValue(search.trim());
  const requested = params.get("status") ?? "";
  const status: LinkStatus = requested in STATUSES ? (requested as LinkStatus) : "queued";

  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => send(api.GET("/api/admin/stats")) });
  const links = useQuery({
    queryKey: ["admin", "links", status, term, page],
    queryFn: () =>
      send(api.GET("/api/admin/links", { params: { query: { status, search: term || undefined, page } } })),
  });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Links</h1>
        <LinkDialog trigger={<Button>Add a link</Button>} />
      </div>
      {stats.data && (
        <p>
          The queue covers <strong>{stats.data.weeks_covered}</strong>{" "}
          {stats.data.weeks_covered === 1 ? "Friday" : "Fridays"}. Visitors clicked{" "}
          <strong>{stats.data.clicks}</strong> times.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {Object.entries(STATUSES).map(([value, { label }]) => (
            <Button
              key={value}
              variant="secondary"
              aria-pressed={value === status}
              className="aria-pressed:bg-ink aria-pressed:text-white"
              onClick={() => {
                setParams({ status: value });
                setPage(1);
              }}
            >
              {label} {stats.data && `(${stats.data[value as LinkStatus]})`}
            </Button>
          ))}
        </div>
        <Input
          type="search"
          aria-label="Search links"
          placeholder="Search"
          className="w-full sm:ml-auto sm:w-60"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>
      <Loaded query={links}>
        {(page) => (
          <>
            {page.data.length === 0 && <p>{term ? `Nothing matches “${term}”.` : STATUSES[status].empty}</p>}
            <ul className="grid gap-4">
              {page.data.map((link, index) => (
                <Row key={link.id} link={link} canGoFirst={index > 0 && !term} />
              ))}
            </ul>
            <Pager page={page} onPage={setPage} />
          </>
        )}
      </Loaded>
    </div>
  );
}

function useChanged() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["links"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
  };
}

function Row({ link, canGoFirst }: { link: AdminLink; canGoFirst: boolean }) {
  const changed = useChanged();
  const move = useMutation({
    mutationFn: (body: { status: LinkStatus; first?: boolean }) =>
      send(
        api.PUT("/api/admin/links/{id}/status", {
          params: { path: { id: link.id } },
          body: { first: false, ...body },
        }),
      ),
    onSuccess: changed,
    onError: (error) => toast.error(messageOf(error)),
  });
  const to = (label: string, status: LinkStatus, first = false) => (
    <Button
      key={label}
      size="sm"
      variant="secondary"
      disabled={move.isPending}
      onClick={() => move.mutate({ status, first })}
    >
      {label}
    </Button>
  );

  return (
    <li className="grid gap-3 border-[3px] border-ink p-4 sm:grid-cols-[1fr_auto]">
      <div className="grid min-w-0 content-start gap-1">
        <p className="text-lg font-bold">
          {link.emoji} {link.title ?? "No title yet"}
        </p>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate underline underline-offset-4"
        >
          {link.url}
        </a>
        {link.description && <p>{link.description}</p>}
        {link.note && (
          <p className="border-l-[3px] border-ink pl-3">
            A visitor says: <q>{link.note}</q>
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {[
            link.category?.name,
            link.minutes && `${link.minutes} min`,
            link.published_at && `live since ${formatDate(link.published_at)}`,
            link.published_at && `${link.clicks} click${link.clicks === 1 ? "" : "s"}`,
            !link.published_at && `added ${formatDate(link.created_at)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {link.missing.length > 0 && (
          <p className="text-sm font-bold text-destructive">
            Missing: {link.missing.map((field) => MISSING[field] ?? field).join(", ")}
          </p>
        )}
      </div>
      <div className="flex flex-wrap content-start gap-2 sm:max-w-56 sm:justify-end">
        <LinkDialog link={link} trigger={<Button size="sm">Edit</Button>} />
        {link.status === "suggested" && [to("Queue it", "queued"), to("Turn down", "rejected")]}
        {link.status === "queued" && [
          link.missing.length === 0 && to("Publish now", "published"),
          canGoFirst && to("Send first", "queued", true),
          to("Turn down", "rejected"),
        ]}
        {link.status === "published" && to("Take down", "queued")}
        {link.status === "rejected" && to("Queue it", "queued")}
        <ConfirmButton
          size="sm"
          variant="link"
          title="Delete this link?"
          description={`${link.url} disappears for good, and so do its ${link.clicks} clicks.`}
          action="Delete it"
          onConfirm={() =>
            send(
              api.DELETE("/api/admin/links/{id}", {
                params: { path: { id: link.id } },
                body: { confirm: link.url },
              }),
            ).then(changed)
          }
        >
          Delete
        </ConfirmButton>
      </div>
    </li>
  );
}

function LinkDialog({ link, trigger }: { link?: AdminLink; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{link ? "Edit the link" : "Add a link"}</DialogTitle>
          <DialogDescription>
            It needs a title, a description, a category and a duration before visitors can see it.
          </DialogDescription>
        </DialogHeader>
        <LinkForm link={link} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function LinkForm({ link, onDone }: { link?: AdminLink; onDone: () => void }) {
  const changed = useChanged();
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => send(api.GET("/api/categories")) });
  const [text, setText] = useState({
    url: link?.url ?? "",
    title: link?.title ?? "",
    description: link?.description ?? "",
  });
  const typed = (field: keyof typeof text) => ({
    name: field,
    value: text[field],
    onChange: (event: { target: { value: string } }) => setText({ ...text, [field]: event.target.value }),
  });

  const read = useMutation({
    mutationFn: () => send(api.POST("/api/admin/metadata", { body: { url: text.url } })),
    onSuccess: (page) =>
      setText({
        url: text.url,
        title: page.title?.slice(0, 120) || text.title,
        description: page.description?.slice(0, 400) || text.description,
      }),
  });
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const body = {
        ...text,
        emoji: String(form.get("emoji")),
        category_id: Number(form.get("category_id")) || null,
        minutes: Number(form.get("minutes")) || null,
        mobile: form.has("mobile"),
        desktop: form.has("desktop"),
      };
      return link
        ? send(api.PATCH("/api/admin/links/{id}", { params: { path: { id: link.id } }, body }))
        : send(api.POST("/api/admin/links", { body }));
    },
    onSuccess: () => {
      changed();
      onDone();
    },
  });
  const error = save.error ?? read.error;

  // Choices only show once loaded: a select that gains its options late would drop the link's category.
  return (
    <Loaded query={categories}>
      {(categories) => (
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            read.reset();
            save.mutate(new FormData(event.currentTarget));
          }}
        >
          <TextField {...typed("url")} type="url" label="Address" placeholder="https://" error={error} />
          <Button
            type="button"
            variant="secondary"
            className="justify-self-start"
            disabled={!text.url || read.isPending}
            onClick={() => {
              save.reset();
              read.mutate();
            }}
          >
            {read.isPending ? "Reading…" : "Fill in from the page"}
          </Button>
          <TextField {...typed("title")} label="Title" maxLength={120} error={error} />
          <TextAreaField
            {...typed("description")}
            label="Description"
            maxLength={400}
            rows={3}
            hint="One or two dry sentences. Visitors decide on this."
            error={error}
          />
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField
              name="category_id"
              label="Category"
              defaultValue={link?.category?.id ?? ""}
              error={error}
            >
              <option value="">None yet</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.emoji} {category.name}
                </option>
              ))}
            </SelectField>
            <TextField
              name="minutes"
              type="number"
              min={1}
              max={600}
              label="Minutes wasted"
              defaultValue={link?.minutes ?? ""}
              error={error}
            />
            <TextField
              name="emoji"
              label="Emoji"
              maxLength={16}
              defaultValue={link?.emoji ?? ""}
              error={error}
            />
          </div>
          <fieldset className="flex flex-wrap gap-6">
            <legend className="mb-2 text-sm font-bold">Works on</legend>
            <Label>
              <Checkbox name="mobile" defaultChecked={link?.mobile ?? true} /> Phones
            </Label>
            <Label>
              <Checkbox name="desktop" defaultChecked={link?.desktop ?? true} /> Computers
            </Label>
          </fieldset>
          <FormError error={error} />
          <Button disabled={save.isPending} className="justify-self-start">
            {link ? "Save" : "Add to the queue"}
          </Button>
        </form>
      )}
    </Loaded>
  );
}
