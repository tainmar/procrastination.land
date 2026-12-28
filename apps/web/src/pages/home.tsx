import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FormError, TextAreaField, TextField } from "@/components/field";
import { LinkList } from "@/components/link-list";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { api, type Link, send } from "@/lib/api";
import { forgetSeen, useSeen } from "@/lib/seen";
import { visit } from "@/lib/visit";

const BREAKS = [
  { label: "🚽 Quick toilet break", minutes: 5 },
  { label: "☕ Long coffee", minutes: 15 },
  { label: "🏖️ Boss is on vacation", minutes: undefined },
] as const;

export function Home() {
  const [minutes, setMinutes] = useState<number | undefined>();

  return (
    <div className="rude">
      <Hero minutes={minutes} onMinutes={setMinutes} />
      <main>
        <LinkList minutes={minutes} />
        <Newsletter />
        <Suggest />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-4 bg-ink px-5 py-8 text-white sm:px-10">
        <p>Made with 😂 from Paris by professional (real) procrastinators</p>
        <a href="/admin" className="underline underline-offset-4">
          Admin
        </a>
      </footer>
    </div>
  );
}

function Hero({ minutes, onMinutes }: { minutes?: number; onMinutes: (minutes?: number) => void }) {
  const [lovesWork, setLovesWork] = useState(false);

  return (
    <header className="border-b-[3px] border-ink bg-mint">
      <nav className="mx-auto flex max-w-[85rem] items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
        <Wordmark />
        <a href="#newsletter" className="font-bold underline underline-offset-4">
          Newsletter
        </a>
      </nav>
      <div className="mx-auto grid max-w-[85rem] items-center gap-10 px-5 py-12 sm:px-10 lg:grid-cols-[3fr_2fr] lg:py-20">
        {lovesWork ? (
          <div className="grid justify-items-start gap-7">
            <h1 className="text-5xl sm:text-7xl">Access denied</h1>
            <p className="max-w-xl text-xl">
              This website is for procrastinators only. Come back when you're ready to waste time properly.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button variant="outline" size="lg" onClick={() => setLovesWork(false)}>
                Fine, I lied
              </Button>
              <Button asChild variant="link" size="lg">
                <a href="https://www.google.com/search?q=how+to+be+productive">Go and be productive</a>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid justify-items-start gap-7">
            <h1 className="text-5xl sm:text-7xl">Do you like working?</h1>
            <div className="flex flex-wrap gap-4">
              <RandomLink minutes={minutes} />
              <Button variant="link" size="lg" onClick={() => setLovesWork(true)}>
                Yes, I love it
              </Button>
            </div>
            <fieldset>
              <legend className="mb-3 font-bold">How long have you got?</legend>
              <div className="flex flex-wrap gap-2">
                {BREAKS.map((option) => (
                  <label
                    key={option.label}
                    className="border-[3px] border-ink bg-white px-3 py-2 font-bold has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3"
                  >
                    <input
                      type="radio"
                      name="break"
                      className="sr-only"
                      checked={minutes === option.minutes}
                      onChange={() => onMinutes(option.minutes)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        <img
          src="/hands.png"
          alt=""
          width={867}
          height={596}
          className="mx-auto hidden w-full max-w-lg lg:block"
        />
      </div>
    </header>
  );
}

const isPhone = () => window.matchMedia("(pointer: coarse)").matches;

/** The next link is picked in advance, so this is a plain link that no popup blocker minds. */
function RandomLink({ minutes }: { minutes?: number }) {
  const seen = useSeen();
  const [last, setLast] = useState<Link>();
  const pick = useQuery({
    queryKey: ["random", minutes, seen],
    queryFn: () =>
      send(
        api.GET("/api/links/random", {
          params: {
            query: {
              max_minutes: minutes,
              device: isPhone() ? "mobile" : "desktop",
              // The latest 800 fit in an address. Nobody has wasted more time than that yet.
              seen: seen.slice(-800).join(",") || undefined,
            },
          },
        }),
      ),
    placeholderData: (previous) => previous,
  });

  if (pick.data === null) {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-xl font-bold">You've seen everything. Time to be productive! 🌱</p>
        <Button variant="outline" size="lg" onClick={forgetSeen}>
          Never. Start over
        </Button>
      </div>
    );
  }

  const link = pick.data;
  return (
    <div className="grid gap-3">
      <Button asChild variant="outline" size="lg">
        <a
          href={link?.url ?? "#links"}
          target={link ? "_blank" : undefined}
          rel="noopener"
          onClick={() => {
            if (link) {
              visit(link);
              setLast(link);
            }
          }}
        >
          {last ? "Again. Waste more" : "No. Waste my time"}
        </a>
      </Button>
      {last && (
        <p role="status">
          That was{" "}
          <a
            href={last.url}
            target="_blank"
            rel="noopener"
            className="font-bold underline underline-offset-4"
          >
            {last.title}
          </a>
          .
        </p>
      )}
    </div>
  );
}

function Newsletter() {
  const subscribe = useMutation({
    mutationFn: (form: FormData) =>
      send(api.POST("/api/newsletter/subscriptions", { body: { email: String(form.get("email")) } })),
  });

  return (
    <section id="newsletter" className="border-y-[3px] border-ink bg-pink px-5 py-16 sm:px-10">
      <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-4xl sm:text-5xl">Two new websites every Friday</h2>
          <p className="text-lg">Just before lunch, when you'd stopped working anyway.</p>
        </div>
        {subscribe.isSuccess ? (
          <p role="status" className="brick bg-white p-6 text-xl font-bold">
            Check your inbox. One click in there and you're in. We know, it's work.
          </p>
        ) : (
          <form
            noValidate
            className="brick grid gap-5 bg-white p-6"
            onSubmit={(event) => {
              event.preventDefault();
              subscribe.mutate(new FormData(event.currentTarget));
            }}
          >
            <TextField
              name="email"
              type="email"
              label="Your email"
              autoComplete="email"
              placeholder="not-your-work-one@example.com"
              hint="We never sell it or spam you. That would take effort."
              error={subscribe.error}
            />
            <FormError error={subscribe.error} />
            <Button disabled={subscribe.isPending}>😋 Feed me</Button>
          </form>
        )}
      </div>
    </section>
  );
}

function Suggest() {
  const suggest = useMutation({
    mutationFn: (form: FormData) =>
      send(
        api.POST("/api/suggestions", {
          body: { url: String(form.get("url")), note: String(form.get("note")) || null },
        }),
      ),
  });

  return (
    <section className="px-5 py-16 sm:px-10">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <h2 className="text-4xl sm:text-5xl">Know a better one?</h2>
          <p className="text-lg">Send it over. If it ruins our afternoon too, it goes up.</p>
        </div>
        {suggest.isSuccess ? (
          <div className="brick grid justify-items-start gap-4 bg-mint p-6">
            <p role="status" className="text-xl font-bold">
              Noted. We'll get to it. Eventually.
            </p>
            <Button variant="outline" onClick={() => suggest.reset()}>
              Suggest another
            </Button>
          </div>
        ) : (
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              suggest.mutate(new FormData(event.currentTarget));
            }}
          >
            <TextField
              name="url"
              type="url"
              inputMode="url"
              label="The website"
              placeholder="https://"
              error={suggest.error}
            />
            <TextAreaField
              name="note"
              label="Why it deserves it (optional)"
              maxLength={500}
              rows={3}
              error={suggest.error}
            />
            <FormError error={suggest.error} />
            <Button className="justify-self-start" disabled={suggest.isPending}>
              Suggest it
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
