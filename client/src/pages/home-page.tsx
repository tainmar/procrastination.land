import { useQuery } from "@tanstack/react-query";
import { Website } from "@shared/schema";
import WebsiteList from "@/components/website-list";
import Filters from "@/components/filters";
import SuggestionForm from "@/components/suggestion-form";
import { useState } from "react";

export default function HomePage() {
  const { data: websites, isLoading } = useQuery<Website[]>({
    queryKey: ["/api/websites"],
  });
  const [category, setCategory] = useState<string | null>(null);
  const [timeEstimate, setTimeEstimate] = useState<number | null>(null);

  const filteredWebsites = websites?.filter((website) => {
    if (category && website.category !== category) return false;
    if (timeEstimate && website.timeEstimate > timeEstimate) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-primary">ProcrastiNation</h1>
          <p className="text-sm text-muted-foreground">Where productivity comes to die 💀</p>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-8 md:grid-cols-[300px_1fr]">
          <aside className="space-y-6">
            <Filters
              category={category}
              timeEstimate={timeEstimate}
              onCategoryChange={setCategory}
              onTimeEstimateChange={setTimeEstimate}
            />
          </aside>

          <div className="space-y-6">
            <WebsiteList websites={filteredWebsites || []} isLoading={isLoading} />
          </div>
        </div>
      </main>

      <section className="border-t bg-muted/50 py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold mb-2">Found a Time-Wasting Gem? 💎</h2>
            <p className="text-muted-foreground">Share your favorite procrastination destination with fellow time-assassins!</p>
          </div>
          <div className="max-w-md mx-auto">
            <SuggestionForm />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          <p>Made with 😂 from Paris</p>
          <p>© 2024 La douceur du vendredi SAS</p>
        </div>
      </footer>
    </div>
  );
}