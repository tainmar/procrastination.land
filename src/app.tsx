import { useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Link } from "../links";
import inOrderAdded from "../links.txt";
import { CATEGORIES, type Category } from "./categories";
import { forgetSeen, markSeen, useSeen } from "./seen";

const REPOSITORY = "https://github.com/tainmar/procrastination.land";
// A Resend inbox. The newsletter skill signs up whoever wrote to it.
const NEWSLETTER = "428a3bc7@trenoirinu.resend.app";

const LINKS = inOrderAdded.toReversed();

const BREAKS = [
  { label: "🚽 Quick toilet break", minutes: 5 },
  { label: "☕ Long coffee", minutes: 15 },
  { label: "🏖️ Boss is on vacation", minutes: Number.POSITIVE_INFINITY },
] as const;

const SORTS = {
  newest: { label: "✨ Latest gems", sort: (links: Link[]) => links },
  quickest: {
    label: "⏱️ Quickest",
    sort: (links: Link[]) => links.toSorted((a, b) => a.minutes - b.minutes),
  },
  oldest: { label: "🏺 Old time-wasters", sort: (links: Link[]) => links.toReversed() },
} as const;

export function App() {
  const [minutes, setMinutes] = useState<number>(Number.POSITIVE_INFINITY);

  return (
    <>
      <Hero minutes={minutes} onMinutes={setMinutes} />
      <main>
        <LinkList minutes={minutes} />
        <Newsletter />
        <AddYours />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-4 bg-ink px-5 py-8 text-white sm:px-10">
        <p>Made with 😂 from Paris by professional (real) procrastinators</p>
        <a href={REPOSITORY} className="underline underline-offset-4">
          Source code
        </a>
      </footer>
    </>
  );
}

function Hero({ minutes, onMinutes }: { minutes: number; onMinutes: (minutes: number) => void }) {
  const [lovesWork, setLovesWork] = useState(false);

  return (
    <header className="border-b-[3px] border-ink bg-mint">
      <nav className="mx-auto flex max-w-[85rem] items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
        <a href="/" className="font-display text-xl sm:text-2xl">
          Procrasti<span className="bg-ink px-1 text-mint">Nation</span>
        </a>
        <span className="flex gap-5 font-bold">
          <a href="#add" className="underline underline-offset-4">
            Add yours
          </a>
          <a href="#newsletter" className="underline underline-offset-4 max-sm:hidden">
            Newsletter
          </a>
        </span>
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
              <a
                className={buttonVariants({ variant: "link", size: "lg" })}
                href="https://www.google.com/search?q=how+to+be+productive"
              >
                Go and be productive
              </a>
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

/** The next website is picked in advance, so this is a plain link that no popup blocker minds. */
function RandomLink({ minutes }: { minutes: number }) {
  const seen = useSeen();
  const [last, setLast] = useState<Link>();
  const next = useMemo(() => {
    const unseen = LINKS.filter(
      (link) => link.minutes <= minutes && !seen.includes(link.url) && !(link.needsComputer && isPhone()),
    );
    return unseen[Math.floor(Math.random() * unseen.length)];
  }, [minutes, seen]);

  if (!next) {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-xl font-bold">You've seen everything. Time to be productive! 🌱</p>
        <Button variant="outline" size="lg" onClick={forgetSeen}>
          Never. Start over
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <a
        className={buttonVariants({ variant: "outline", size: "lg" })}
        href={next.url}
        target="_blank"
        rel="noopener"
        onClick={() => {
          // Once the browser has followed this address, not before: it changes the address.
          setTimeout(() => {
            setLast(next);
            markSeen(next.url);
          });
        }}
      >
        {last ? "Again. Waste more" : "No. Waste my time"}
      </a>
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

function LinkList({ minutes }: { minutes: number }) {
  const [category, setCategory] = useState<Category | "">("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const seen = useSeen();
  const links = SORTS[sort].sort(
    LINKS.filter((link) => link.minutes <= minutes && (!category || link.category === category)),
  );

  return (
    <section id="links" className="mx-auto max-w-[85rem] px-5 py-16 sm:px-10">
      <div className="mb-10 grid gap-6">
        <h2 className="text-4xl sm:text-5xl" aria-live="polite">
          {links.length} way{links.length === 1 ? "" : "s"} to avoid your job
        </h2>
        <div className="flex flex-wrap gap-3">
          <NativeSelect
            aria-label="Category"
            className="font-bold"
            value={category}
            onChange={(event) => setCategory(event.target.value as Category | "")}
          >
            <NativeSelectOption value="">🤷 Anything goes</NativeSelectOption>
            {(Object.keys(CATEGORIES) as Category[]).map((name) => {
              const count = LINKS.filter((link) => link.category === name).length;
              return (
                count > 0 && (
                  <NativeSelectOption key={name} value={name}>
                    {CATEGORIES[name].emoji} {name} ({count})
                  </NativeSelectOption>
                )
              );
            })}
          </NativeSelect>
          <NativeSelect
            aria-label="Order"
            className="font-bold"
            value={sort}
            onChange={(event) => setSort(event.target.value as keyof typeof SORTS)}
          >
            {Object.entries(SORTS).map(([value, { label }]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      {links.length === 0 && (
        <div className="grid justify-items-start gap-4">
          <p className="text-xl">Nothing that quick in there. Take a longer break.</p>
          <Button onClick={() => setCategory("")}>Look everywhere</Button>
        </div>
      )}
      <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {links.map((link) => (
          <Card key={link.url} link={link} seen={seen.includes(link.url)} />
        ))}
      </ul>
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
        onClick={() => markSeen(link.url)}
        onAuxClick={(event) => event.button === 1 && markSeen(link.url)}
        className="brick brick-lift flex w-full flex-col bg-white"
      >
        <span
          className="flex items-end justify-between border-b-[3px] border-ink px-4 pt-6 pb-3"
          style={{ backgroundColor: seen ? "#e4e4e4" : CATEGORIES[link.category].color }}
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
            <span>{link.category}</span>
            {seen ? (
              <span className="font-bold">✓ Time wasted</span>
            ) : (
              link.needsComputer && <span className="font-bold">💻 Needs a computer</span>
            )}
          </span>
        </span>
      </a>
    </li>
  );
}

const SIGN_UP = `mailto:${NEWSLETTER}?subject=${encodeURIComponent("Feed me")}&body=${encodeURIComponent("Press send. That's the whole form.")}`;

function Newsletter() {
  return (
    <section id="newsletter" className="border-y-[3px] border-ink bg-pink px-5 py-16 sm:px-10">
      <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-4xl sm:text-5xl">New websites, by email</h2>
          <p className="text-lg">Whenever we get round to it. You know how it is.</p>
        </div>
        <div className="brick grid gap-5 bg-white p-6">
          <p className="text-lg">
            Too lazy to build a form, so send us an email. It's already written. You press send.
          </p>
          <a className={buttonVariants({ size: "lg" })} href={SIGN_UP}>
            😋 Feed me
          </a>
          <p className="text-sm">
            Nothing opened? Send anything to
            <span className="my-1 block text-base font-bold break-all select-all">{NEWSLETTER}</span>
            We only use your address for this, and every email has a way out.
          </p>
        </div>
      </div>
    </section>
  );
}

const instructions = (
  website: string,
) => `Add a website to ProcrastiNation, a list of websites for wasting time.

Website: ${website || "[paste its address here]"}
Repository: ${REPOSITORY}

1. Visit the website, so that you describe what it really does.
2. Fork the repository and add the website at the end of links.txt. The top of that file explains the format.
3. Run "node links.ts" and fix what it complains about.
4. Open a pull request that changes nothing but links.txt.`;

function AddYours() {
  const [website, setWebsite] = useState("");
  const [copied, setCopied] = useState<"yes" | "failed">();
  const text = instructions(website.trim());

  return (
    <section id="add" className="px-5 py-16 sm:px-10">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <h2 className="text-4xl sm:text-5xl">Know a better one?</h2>
          <p className="text-lg">
            Don't do it yourself. Give this to your AI agent, and it opens the pull request. If the website
            ruins our afternoon too, it goes up.
          </p>
          <p>
            No agent?{" "}
            <a
              href={`${REPOSITORY}/edit/main/links.txt`}
              target="_blank"
              rel="noopener"
              className="font-bold underline underline-offset-4"
            >
              Edit the list on GitHub
            </a>
            , like in the old days.
          </p>
        </div>
        <div className="grid gap-5">
          <div className="grid gap-2">
            <label htmlFor="website" className="font-bold">
              The website
            </label>
            <Input
              id="website"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://"
              value={website}
              onChange={(event) => {
                setWebsite(event.target.value);
                setCopied(undefined);
              }}
            />
          </div>
          <pre className="border-[3px] border-ink bg-muted p-4 text-sm wrap-anywhere whitespace-pre-wrap select-all">
            {text}
          </pre>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              size="lg"
              onClick={() =>
                navigator.clipboard.writeText(text).then(
                  () => setCopied("yes"),
                  () => setCopied("failed"),
                )
              }
            >
              Copy for my agent
            </Button>
            <p role="status" className="font-bold">
              {copied === "yes" && "Copied. Now go and delegate."}
              {copied === "failed" && "Your browser said no. Click the text and copy it yourself."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
