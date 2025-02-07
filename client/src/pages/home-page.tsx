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
            <SuggestionForm />
          </aside>

          <div className="space-y-6">
            <WebsiteList websites={filteredWebsites || []} isLoading={isLoading} />
          </div>
        </div>
      </main>

      <footer className="border-t mt-16">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          <p>Made with 😂 from Paris</p>
          <p>© 2024 La douceur du vendredi SAS</p>
        </div>
      </footer>
    </div>
  );
}