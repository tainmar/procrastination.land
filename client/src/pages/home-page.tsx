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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function HomePage() {
  const { data: websites, isLoading: websitesLoading } = useQuery<Website[]>({
    queryKey: ["/api/websites"],
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("quickie");
  const [showRandomWebsite, setShowRandomWebsite] = useState(false);
  const [selectedRandomWebsite, setSelectedRandomWebsite] = useState<Website | null>(null);

  const getUnvisitedWebsites = () => {
    if (!websites) return [];
    const visitedWebsites = JSON.parse(localStorage.getItem("visited_websites") || "[]");
    return websites.filter(w => !visitedWebsites.includes(w.id));
  };

  const handleRandomWebsite = () => {
    const unvisitedWebsites = getUnvisitedWebsites();
    if (unvisitedWebsites.length > 0) {
      const randomWebsite = unvisitedWebsites[Math.floor(Math.random() * unvisitedWebsites.length)];
      setSelectedRandomWebsite(randomWebsite);
      setShowRandomWebsite(true);
      setTimeout(() => {
        setShowRandomWebsite(false);
        const visitedWebsites = JSON.parse(localStorage.getItem("visited_websites") || "[]");
        localStorage.setItem("visited_websites", JSON.stringify([...visitedWebsites, randomWebsite.id]));
        window.open(randomWebsite.url, "_blank");
      }, 2000);
    }
  };

  const filteredAndSortedWebsites = websites?.filter((website) => {
    if (selectedCategory && website.categoryId !== selectedCategory) return false;
    return true;
  }).sort((a, b) => {
    switch (sortBy) {
      case "quickie":
        return a.timeEstimate - b.timeEstimate;
      case "marathon":
        return b.timeEstimate - a.timeEstimate;
      default:
        return 0;
    }
  });

  const category = selectedRandomWebsite ? categories?.find(c => c.id === selectedRandomWebsite.categoryId) : null;

  return (
    <div className="min-h-screen bg-[#f0f0f0]">
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-4 overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMSIgZmlsbD0iIzAwMCIgZmlsbC1vcGFjaXR5PSIwLjEiLz48L3N2Zz4=')] opacity-50"></div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 -rotate-2"
        >
          <div className="bg-white p-8 rounded-none border-4 border-black shadow-[8px_8px_0_0_#000] max-w-2xl mx-auto">
            <div className="absolute -top-3 -right-3 w-6 h-6 bg-[#00FF8C] border-2 border-black transform rotate-12"></div>
            <div className="absolute -bottom-3 -left-3 w-6 h-6 bg-[#FF00FF] border-2 border-black transform -rotate-12"></div>

            <h1 className="text-4xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-[#FF00FF] via-[#00FF8C] to-[#00FFFF] text-transparent bg-clip-text">ProcrastiNation</h1>
            <p className="text-lg md:text-xl text-gray-600 mb-8">Where productivity comes to die 💀</p>

            <Button
              size="lg"
              onClick={handleRandomWebsite}
              className="text-lg border-4 border-black bg-[#00FF8C] hover:bg-[#00CC70] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
              disabled={getUnvisitedWebsites().length === 0}
            >
              🎲 Distract me! Uselessness is the new black
            </Button>

            {getUnvisitedWebsites().length === 0 && (
              <p className="text-sm text-gray-500 mt-2">
                You've visited all websites! Time to touch some grass? 🌱
              </p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10"
        >
          <Button
            variant="outline"
            size="lg"
            className="animate-bounce border-4 border-black bg-white text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
            onClick={() => window.scrollTo({ top: window.innerHeight, behavior: 'smooth' })}
            style={{ animationDuration: '3s' }}
          >
            👇 See More Ways to Waste Time
          </Button>
        </motion.div>
      </section>

      <Dialog open={showRandomWebsite} onOpenChange={setShowRandomWebsite}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-center">
              {selectedRandomWebsite && (
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold">🎉 Get Ready to Waste Time!</h2>
                  <div className="space-y-2">
                    <p className="text-lg">Category: {category?.name}</p>
                    <p className="text-lg">Estimated Time: {selectedRandomWebsite.timeEstimate}min</p>
                  </div>
                  <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                </div>
              )}
            </DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <main className="container mx-auto px-4 py-8 bg-white/50 backdrop-blur-sm rounded-t-3xl -mt-8 relative z-20">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex gap-2 flex-wrap">
              <Badge
                variant={selectedCategory === null ? "default" : "outline"}
                className="cursor-pointer shadow-sm hover:shadow transition-shadow"
                onClick={() => setSelectedCategory(null)}
              >
                All
              </Badge>
              {categories?.map((category) => (
                <Badge
                  key={category.id}
                  variant={selectedCategory === category.id ? "default" : "outline"}
                  className="cursor-pointer shadow-sm hover:shadow transition-shadow"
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
              <SelectTrigger className="w-full sm:w-[200px] shadow-sm">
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

      <section className="border-t bg-gradient-to-b from-[#00FF8C] to-white py-16 relative">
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

      <footer className="border-t bg-white/50">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          <p>Made with 😂 from Paris</p>
          <p>© 2024 La douceur du vendredi SAS</p>
        </div>
      </footer>
    </div>
  );
}