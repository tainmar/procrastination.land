import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { messageOf } from "@/lib/api";

/** Shows a query's data, or what stands in the way of it. */
export function Loaded<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) {
    return children(query.data);
  }
  if (query.isError) {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert" className="font-bold text-destructive">
          {messageOf(query.error)}
        </p>
        <Button variant="outline" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <p role="status">Loading…</p>;
}

export function Pager({
  page,
  onPage,
}: {
  page: { page: number; per_page: number; total: number };
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(page.total / page.per_page));
  if (last === 1) {
    return null;
  }
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
      <Button variant="secondary" disabled={page.page <= 1} onClick={() => onPage(page.page - 1)}>
        Previous
      </Button>
      <span>
        Page {page.page} of {last}
      </span>
      <Button variant="secondary" disabled={page.page >= last} onClick={() => onPage(page.page + 1)}>
        Next
      </Button>
    </nav>
  );
}

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const formatDate = (value: string) => date.format(new Date(value));
export const formatDateTime = (value: string) => dateTime.format(new Date(value));
