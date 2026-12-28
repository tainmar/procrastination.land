import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, TextField } from "@/components/field";
import { Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api, type Category, send } from "@/lib/api";

function useChanged() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["links"] });
    queryClient.invalidateQueries({ queryKey: ["admin"] });
  };
}

export function Component() {
  const changed = useChanged();
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => send(api.GET("/api/categories")) });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Categories</h1>
        <CategoryDialog trigger={<Button>Add a category</Button>} />
      </div>
      <Loaded query={categories}>
        {(categories) => (
          <ul className="grid gap-4 sm:grid-cols-2">
            {categories.map((category) => (
              <li
                key={category.id}
                className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-ink p-4"
                style={{ backgroundColor: category.color }}
              >
                <p>
                  <strong className="text-lg">
                    {category.emoji} {category.name}
                  </strong>{" "}
                  · {category.links} live
                </p>
                <div className="flex gap-2">
                  <CategoryDialog
                    category={category}
                    trigger={
                      <Button size="sm" variant="secondary">
                        Edit
                      </Button>
                    }
                  />
                  <ConfirmButton
                    size="sm"
                    variant="secondary"
                    title={`Delete ${category.name}?`}
                    description="Its links stay, without a category. Queued ones can't go out until they have a new one."
                    action="Delete it"
                    onConfirm={() =>
                      send(
                        api.DELETE("/api/admin/categories/{id}", {
                          params: { path: { id: category.id } },
                          body: { confirm: category.name },
                        }),
                      ).then(changed)
                    }
                  >
                    Delete
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}

function CategoryDialog({ category, trigger }: { category?: Category; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const changed = useChanged();
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const body = {
        name: String(form.get("name")),
        emoji: String(form.get("emoji")),
        color: String(form.get("color")),
      };
      return category
        ? send(api.PATCH("/api/admin/categories/{id}", { params: { path: { id: category.id } }, body }))
        : send(api.POST("/api/admin/categories", { body }));
    },
    onSuccess: () => {
      changed();
      setOpen(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{category ? `Edit ${category.name}` : "Add a category"}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(new FormData(event.currentTarget));
          }}
        >
          <TextField name="name" label="Name" defaultValue={category?.name} error={save.error} />
          <div className="grid grid-cols-2 gap-5">
            <TextField name="emoji" label="Emoji" defaultValue={category?.emoji} error={save.error} />
            <TextField
              name="color"
              type="color"
              label="Color"
              className="p-1"
              defaultValue={category?.color.toLowerCase() ?? "#94e8b4"}
              error={save.error}
            />
          </div>
          <FormError error={save.error} />
          <Button disabled={save.isPending} className="justify-self-start">
            Save
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
