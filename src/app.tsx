import { useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import links from "../links.json";
import { CATEGORIES, type Category } from "./categories";
import { forgetSeen, markSeen, useSeen } from "./seen";

type Link = {
  url: string;
  emoji: string;
  title: string;
  description: string;
  category: Category;
  minutes: number;
  needsComputer?: boolean;
};

// links.test.ts checks the file.
const LINKS = links as Link[];

const REPOSITORY = "https://github.com/tainmar/procrastination.land";

const PROMPT = `Add a website to ProcrastiNation, a list of websites for wasting time. If I haven't told you which website, ask me.

Repository: ${REPOSITORY}

1. Visit the website, so that you describe what it really does.
2. Fork the repository and add the website at the top of links.json. AGENTS.md explains how.
3. Open a pull request that changes nothing but links.json.`;

export function App() {
  return (
    <>
      <header className="border-b-[3px] border-ink bg-mint">
        <nav className="mx-auto flex max-w-[85rem] items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
          <a href="/" className="font-display text-xl sm:text-2xl">
            Procrasti<span className="bg-ink px-1 text-mint">Nation</span>
          </a>
          <a href="#add" className="font-bold underline underline-offset-4">
            Add a website
          </a>
        </nav>
        <div className="mx-auto grid max-w-[85rem] items-center gap-10 px-5 py-12 sm:px-10 lg:grid-cols-[3fr_2fr] lg:py-16">
          <div className="grid justify-items-start gap-8">
            <h1 className="text-5xl leading-[1.2] sm:text-7xl sm:leading-[1.2]">
              Where productivity comes to die
            </h1>
            <RandomLink />
          </div>
          <img
            src="/hands.png"
            alt=""
            width={867}
            height={596}
            className="mx-auto hidden w-full max-w-lg lg:block"
          />
        </div>
      </header>
      <main>
        <LinkList />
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

const isPhone = () => window.matchMedia("(pointer: coarse)").matches;

/** The next website is picked in advance, so this is a plain link that no popup blocker minds. */
function RandomLink() {
  const seen = useSeen();
  const next = useMemo(() => {
    const unseen = LINKS.filter((link) => !seen.includes(link.url) && !(link.needsComputer && isPhone()));
    return unseen[Math.floor(Math.random() * unseen.length)];
  }, [seen]);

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
    <a
      className={buttonVariants({ variant: "outline", size: "lg" })}
      href={next.url}
      target="_blank"
      rel="noopener"
      // Once the browser has followed this address, not before: it changes the address.
      onClick={() => setTimeout(() => markSeen(next.url))}
    >
      Waste my time
    </a>
  );
}

function LinkList() {
  const [category, setCategory] = useState<Category | "">("");
  const [minutes, setMinutes] = useState("");
  const seen = useSeen();
  const shown = LINKS.filter(
    (link) => (!category || link.category === category) && (!minutes || link.minutes <= Number(minutes)),
  );

  return (
    <section id="links" className="mx-auto max-w-[85rem] px-5 py-16 sm:px-10">
      <div className="mb-10 grid gap-6">
        <h2 className="text-4xl sm:text-5xl" aria-live="polite">
          {shown.length} way{shown.length === 1 ? "" : "s"} to avoid your job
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
            aria-label="Time"
            className="font-bold"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          >
            <NativeSelectOption value="">🏖️ All day</NativeSelectOption>
            <NativeSelectOption value="15">☕ 15 min or less</NativeSelectOption>
            <NativeSelectOption value="5">🚽 5 min or less</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>

      {shown.length === 0 && <p className="text-xl">Nothing that quick in there. Take a longer break.</p>}
      <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {shown.map((link) => (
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

function AddYours() {
  const [copied, setCopied] = useState<"yes" | "failed">();

  return (
    <section id="add" className="border-t-[3px] border-ink bg-pink px-5 py-16 sm:px-10">
      <div className="mx-auto grid max-w-[85rem] justify-items-start gap-6">
        <h2 className="text-4xl sm:text-5xl">Know a better one?</h2>
        <p className="max-w-2xl text-lg">
          Don't add it yourself. Paste this prompt into your AI agent, and let it do the work.
        </p>
        <Button
          size="lg"
          onClick={() =>
            navigator.clipboard.writeText(PROMPT).then(
              () => setCopied("yes"),
              () => setCopied("failed"),
            )
          }
        >
          Copy the prompt
        </Button>
        <p role="status" className="font-bold empty:hidden">
          {copied === "yes" && "Copied. Now go and delegate."}
          {copied === "failed" && "Your browser said no. Copy it yourself:"}
        </p>
        {copied === "failed" && (
          <pre className="w-full max-w-3xl border-[3px] border-ink bg-white p-4 text-sm wrap-anywhere whitespace-pre-wrap select-all">
            {PROMPT}
          </pre>
        )}
      </div>
    </section>
  );
}
