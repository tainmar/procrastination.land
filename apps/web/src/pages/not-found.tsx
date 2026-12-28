import { type ReactNode, useEffect } from "react";
import { Link, useRouteError } from "react-router";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { report } from "@/lib/errors";

export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="rude flex min-h-dvh flex-col bg-mint p-5 sm:p-10">
      <title>{`${title} · ProcrastiNation`}</title>
      <Wordmark />
      <div className="my-auto grid max-w-2xl justify-items-start gap-6 py-12">
        <h1 className="text-5xl sm:text-7xl">{title}</h1>
        {children}
      </div>
    </main>
  );
}

const home = (
  <Button asChild variant="outline" size="lg">
    <Link to="/">Find something worse to do</Link>
  </Button>
);

export function NotFound() {
  return (
    <Message title="Nothing here">
      <p className="text-xl">You got lost on a website made for getting lost. Impressive.</p>
      {home}
    </Message>
  );
}

export function Broken() {
  const error = useRouteError();
  useEffect(() => report(error), [error]);

  return (
    <Message title="It broke">
      <p className="text-xl">Somebody was supposed to fix this. They put it off. Reload the page.</p>
      {home}
    </Message>
  );
}
