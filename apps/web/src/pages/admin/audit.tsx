import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { formatDateTime, Loaded, Pager } from "@/components/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Schemas, send } from "@/lib/api";

const OUTCOMES: Record<Schemas["Outcome"], string> = { ok: "Done", refused: "Refused", failed: "Failed" };

export function Component() {
  const [page, setPage] = useState(1);
  const entries = useQuery({
    queryKey: ["admin", "audit", page],
    queryFn: () => send(api.GET("/api/admin/audit", { params: { query: { page } } })),
  });

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl">Log</h1>
      <p>Every call an agent makes, and every change made on these pages.</p>
      <Loaded query={entries}>
        {(page) =>
          page.data.length === 0 ? (
            <p>Nothing has happened. Perfect.</p>
          ) : (
            <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>What</TableHead>
                    <TableHead>Outcome</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {page.data.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap">{formatDateTime(entry.created_at)}</TableCell>
                      <TableCell>{entry.token_name ?? "Admin pages"}</TableCell>
                      <TableCell className="max-w-md">
                        <code className="font-bold">{entry.action}</code>
                        {entry.channel === "mcp" && (
                          <code className="block text-sm break-all">{JSON.stringify(entry.arguments)}</code>
                        )}
                      </TableCell>
                      <TableCell>
                        <strong className={entry.outcome === "ok" ? "" : "text-destructive"}>
                          {OUTCOMES[entry.outcome]}
                        </strong>
                        {entry.message && <p className="max-w-xs text-sm">{entry.message}</p>}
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
