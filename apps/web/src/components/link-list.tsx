import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { api, type Link, messageOf, type Schemas, send } from "@/lib/api";
import { useSeen } from "@/lib/seen";
import { visit } from "@/lib/visit";

const SORTS: Record<Schemas["Sort"], string> = {
  newest: "✨ Latest gems",
  popular: "🔥 Most wasted",
  quickest: "⏱️ Quickest",
  oldest: "🏺 Old time-wasters",
};

export function LinkList({ minutes }: { minutes?: number }) {
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<Schemas["Sort"]>("newest");
  const seen = useSeen();

  const categories = useQuery({ queryKey: ["categories"], queryFn: () => send(api.GET("/api/categories")) });
  const links = useInfiniteQuery({
    queryKey: ["links", minutes, category, sort],
    queryFn: ({ pageParam }) =>
      send(
        api.GET("/api/links", {
          params: { query: { max_minutes: minutes, category: category || undefined, sort, page: pageParam } },
        }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.per_page < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const total = links.data?.pages[0]?.total;

  return (
    <section id="links" className="mx-auto max-w-[85rem] px-5 py-16 sm:px-10">
      <div className="mb-10 grid gap-6">
        <h2 className="text-4xl sm:text-5xl" aria-live="polite">
          {total === undefined
            ? "Ways to avoid your job"
            : `${total} way${total === 1 ? "" : "s"} to avoid your job`}
        </h2>
        <div className="flex flex-wrap gap-3">
          <NativeSelect
            aria-label="Category"
            className="font-bold"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <NativeSelectOption value="">🤷 Anything goes</NativeSelectOption>
            {categories.data
              ?.filter((category) => category.links > 0)
              .map((category) => (
                <NativeSelectOption key={category.id} value={category.slug}>
                  {category.emoji} {category.name} ({category.links})
                </NativeSelectOption>
              ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Order"
            className="font-bold"
            value={sort}
            onChange={(event) => setSort(event.target.value as Schemas["Sort"])}
          >
            {Object.entries(SORTS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      {links.isError && !links.data && (
        <div className="grid justify-items-start gap-4">
          <p role="alert" className="text-xl font-bold">
            {messageOf(links.error)}
          </p>
          <Button onClick={() => links.refetch()}>Try again</Button>
        </div>
      )}
      {total === 0 && (
        <div className="grid justify-items-start gap-4">
          <p className="text-xl">Nothing that quick in there. Take a longer break.</p>
          {category && <Button onClick={() => setCategory("")}>Look everywhere</Button>}
        </div>
      )}
      <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {links.isPending
          ? Array.from({ length: 8 }, (_, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholders have nothing else
              <li key={index} className="h-80 border-[3px] border-ink bg-muted" />
            ))
          : links.data?.pages
              .flatMap((page) => page.data)
              .map((link) => <Card key={link.id} link={link} seen={seen.includes(link.id)} />)}
      </ul>
      {links.hasNextPage && (
        <Button
          size="lg"
          className="mt-12"
          disabled={links.isFetchingNextPage}
          onClick={() => links.fetchNextPage()}
        >
          There's more
        </Button>
      )}
    </section>
  );
}

function Card({ link, seen }: { link: Link; seen: boolean }) {
  return (
    <li className="flex">
      <a
        href={link.url}
        target="_blank"
        rel="noopener"
        onClick={() => visit(link)}
        onAuxClick={(event) => event.button === 1 && visit(link)}
        className="brick brick-lift flex w-full flex-col bg-white"
      >
        <span
          className="flex items-end justify-between border-b-[3px] border-ink px-4 pt-6 pb-3"
          style={{ backgroundColor: seen ? "#e4e4e4" : link.category?.color }}
        >
          <span aria-hidden="true" className={`text-6xl leading-none ${seen ? "grayscale" : ""}`}>
            {link.emoji}
          </span>
          <span className="font-display text-2xl">
            {link.minutes} <span className="text-sm">min</span>
          </span>
        </span>
        <span className="flex flex-1 flex-col gap-2 p-4">
          <span className="text-xl leading-tight font-bold">{link.title}</span>
          <span className="flex-1">{link.description}</span>
          <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{link.category?.name}</span>
            {seen ? (
              <span className="font-bold">✓ Time wasted</span>
            ) : (
              !link.mobile && <span className="font-bold">💻 Needs a computer</span>
            )}
          </span>
        </span>
      </a>
    </li>
  );
}
