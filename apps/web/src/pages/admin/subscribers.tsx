import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { formatDate, Loaded, Pager } from "@/components/states";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Schemas, send } from "@/lib/api";

const STATES: Record<Schemas["SubscriberState"], string> = {
  active: "Gets it",
  unconfirmed: "Hasn't confirmed",
  unsubscribed: "Unsubscribed",
};

export function Component() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDeferredValue(search.trim());
  const subscribers = useQuery({
    queryKey: ["admin", "subscribers", term, page],
    queryFn: () =>
      send(api.GET("/api/admin/subscribers", { params: { query: { search: term || undefined, page } } })),
  });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Subscribers</h1>
        <Input
          type="search"
          aria-label="Search subscribers"
          placeholder="Search"
          className="w-full sm:w-60"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>
      <Loaded query={subscribers}>
        {(page) =>
          page.data.length === 0 ? (
            <p>{term ? `Nobody matches “${term}”.` : "Nobody yet."}</p>
          ) : (
            <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>State</TableHead>
                    <TableHead>Since</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {page.data.map((subscriber) => (
                    <TableRow key={subscriber.id}>
                      <TableCell>{subscriber.email}</TableCell>
                      <TableCell>{STATES[subscriber.state]}</TableCell>
                      <TableCell>{formatDate(subscriber.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <ConfirmButton
                          size="sm"
                          variant="link"
                          title="Erase this subscriber?"
                          description={`We forget ${subscriber.email} completely, including that they unsubscribed if they did.`}
                          action="Erase it"
                          onConfirm={() =>
                            send(
                              api.DELETE("/api/admin/subscribers/{id}", {
                                params: { path: { id: subscriber.id } },
                                body: { confirm: subscriber.email },
                              }),
                            ).then(() => queryClient.invalidateQueries({ queryKey: ["admin"] }))
                          }
                        >
                          Erase
                        </ConfirmButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pager page={page} onPage={setPage} />
            </div>
          )
        }
      </Loaded>
    </div>
  );
}
