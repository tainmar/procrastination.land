import type { ReactNode } from "react";
import { Wordmark } from "@/components/wordmark";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-mint p-5">
      <title>{`${title} · ProcrastiNation`}</title>
      <div className="grid w-full max-w-md gap-6">
        <Wordmark />
        <div className="brick grid gap-6 bg-white p-6">
          <h1 className="text-3xl">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
