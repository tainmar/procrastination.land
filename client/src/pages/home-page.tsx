import { useQuery } from "@tanstack/react-query";
import { Website, Category, sortOptions, SortOption } from "@shared/schema";
import WebsiteList from "@/components/website-list";
import SuggestionForm from "@/components/suggestion-form";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function HomePage() {
  const { data: websites, isLoading: websitesLoading } = useQuery<Website[]>({
    queryKey: ["/api/websites"],
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("vibing");

  const filteredAndSortedWebsites = websites?.filter((website) => {
    if (selectedCategory && website.categoryId !== selectedCategory) return false;
    return true;
  }).sort((a, b) => {
    switch (sortBy) {
      case "vibing":
        return (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes);
      case "quickie":
        return a.timeEstimate - b.timeEstimate;
      case "marathon":
        return b.timeEstimate - a.timeEstimate;
      default:
        return 0;
    }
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex gap-2 flex-wrap">
              <Badge
                variant={selectedCategory === null ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedCategory(null)}
              >
                All
              </Badge>
              {categories?.map((category) => (
                <Badge
                  key={category.id}
                  variant={selectedCategory === category.id ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setSelectedCategory(category.id)}
                  style={{
                    backgroundColor: selectedCategory === category.id ? category.color : 'transparent',
                    borderColor: category.color,
                    color: selectedCategory === category.id ? 'white' : category.color,
                  }}
                >
                  {category.name}
                </Badge>
              ))}
            </div>

            <Select
              value={sortBy}
              onValueChange={(value) => setSortBy(value as SortOption)}
            >
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="How much time you got?" />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <WebsiteList 
            websites={filteredAndSortedWebsites || []} 
            isLoading={websitesLoading || categoriesLoading} 
          />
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