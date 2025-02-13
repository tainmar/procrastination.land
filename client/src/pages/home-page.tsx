import { useQuery } from "@tanstack/react-query";
import { Website, Category, sortOptions, SortOption, insertNewsletterSchema, PaginatedResponse } from "@shared/schema";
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
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { RandomWebsiteModal } from "@/components/random-website-modal";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from "@/components/ui/pagination";

type TimeSort = "quickie" | "marathon";
type DateSort = "newest" | "oldest";

const timeSortOptions = [
  { value: "quickie" as TimeSort, label: "Quickie (shortest first)" },
  { value: "marathon" as TimeSort, label: "Marathon (longest first)" },
];

const dateSortOptions = [
  { value: "newest" as DateSort, label: "Newest first" },
  { value: "oldest" as DateSort, label: "Oldest first" },
];


export default function HomePage() {
  const [page, setPage] = useState(1);
  const { data: websitesData, isLoading: websitesLoading } = useQuery<PaginatedResponse<Website>>({
    queryKey: ["/api/websites", page],
    parameters: { page, per_page: 20 },
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });

  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [timeSort, setTimeSort] = useState<TimeSort>("quickie");
  const [dateSort, setDateSort] = useState<DateSort>("newest");
  const [selectedWebsite, setSelectedWebsite] = useState<Website | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { toast } = useToast();
  const [email, setEmail] = useState("");

  const getUnvisitedWebsites = () => {
    if (!websitesData?.items) return [];
    const visitedWebsites = JSON.parse(
      localStorage.getItem("visited_websites") || "[]",
    );
    return websitesData.items.filter((w) => !visitedWebsites.includes(w.id));
  };

  const handleRandomWebsite = () => {
    const unvisitedWebsites = getUnvisitedWebsites();
    if (unvisitedWebsites.length > 0) {
      const randomWebsite =
        unvisitedWebsites[Math.floor(Math.random() * unvisitedWebsites.length)];
      setSelectedWebsite(randomWebsite);
      setIsModalOpen(true);
    }
  };

  const handleConfirmRandomWebsite = () => {
    if (selectedWebsite) {
      window.open(selectedWebsite.url, "_blank");
      const visitedWebsites = JSON.parse(
        localStorage.getItem("visited_websites") || "[]",
      );
      localStorage.setItem(
        "visited_websites",
        JSON.stringify([...visitedWebsites, selectedWebsite.id]),
      );
      setIsModalOpen(false);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = insertNewsletterSchema.parse({ email });
      await apiRequest("POST", "/api/newsletters", data);
      setEmail("");
      toast({
        title: "Successfully subscribed! 🎉",
        description: "Get ready for some quality procrastination content!",
      });
    } catch (error) {
      toast({
        title: "Oops! Something went wrong",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    }
  };

  const isNewAddition = (date: string) => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    return new Date(date) > oneWeekAgo;
  };

  const filteredAndSortedWebsites = websitesData?.items
    ?.filter((website) => {
      if (selectedCategory && website.categoryId !== selectedCategory)
        return false;
      return true;
    })
    .sort((a, b) => {
      if (timeSort === "quickie") return a.timeEstimate - b.timeEstimate;
      if (timeSort === "marathon") return b.timeEstimate - a.timeEstimate;
      if (dateSort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  return (
    <div className="min-h-screen bg-[#f0f0f0]">
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-4 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 -rotate-2"
        >
          <div className="bg-white p-8 rounded-none border-4 border-black shadow-[8px_8px_0_0_#000] max-w-2xl mx-auto">
            <h1 className="text-4xl md:text-6xl font-bold mb-4 text-[#1a1a1a] title-font">
              ProcrastiNation
            </h1>
            <p className="text-lg md:text-xl text-gray-600 mb-8">
              Where productivity comes to die 💀
            </p>

            <Button
              size="lg"
              onClick={handleRandomWebsite}
              className="text-lg border-4 border-black bg-[#94E8B4] hover:bg-[#7BC496] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
              disabled={getUnvisitedWebsites().length === 0}
            >
              🎲 Distract me from work!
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
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10"
        >
          <Button
            variant="outline"
            size="lg"
            className="border-4 border-black bg-white text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
            onClick={() =>
              window.scrollTo({ top: window.innerHeight, behavior: "smooth" })
            }
          >
            👇 See More Ways to Waste Time
          </Button>
        </motion.div>
      </section>

      <main className="container mx-auto px-4 py-16 bg-white/50 backdrop-blur-sm rounded-t-3xl -mt-8 relative z-20">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex gap-2 flex-wrap">
              <Badge
                variant={selectedCategory === null ? "default" : "outline"}
                className="border-2 border-black shadow-[2px_2px_0_0_#000] cursor-pointer hover:translate-y-[-2px] hover:translate-x-[-2px] hover:shadow-[3px_3px_0_0_#000] transition-all"
                onClick={() => setSelectedCategory(null)}
              >
                All
              </Badge>
              {categories?.map((category) => (
                <Badge
                  key={category.id}
                  variant={
                    selectedCategory === category.id ? "default" : "outline"
                  }
                  className="border-2 border-black shadow-[2px_2px_0_0_#000] cursor-pointer hover:translate-y-[-2px] hover:translate-x-[-2px] hover:shadow-[3px_3px_0_0_#000] transition-all"
                  onClick={() => setSelectedCategory(category.id)}
                  style={{
                    backgroundColor:
                      selectedCategory === category.id
                        ? category.color
                        : "transparent",
                    borderColor: "black",
                    color: "black",
                  }}
                >
                  {category.name}
                </Badge>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap">
              <Select
                value={timeSort}
                onValueChange={(value) => setTimeSort(value as TimeSort)}
              >
                <SelectTrigger className="w-full sm:w-[200px] border-2 border-black shadow-[2px_2px_0_0_#000] hover:translate-y-[-2px] hover:translate-x-[-2px] hover:shadow-[3px_3px_0_0_#000] transition-all">
                  <SelectValue placeholder="How much time you got?" />
                </SelectTrigger>
                <SelectContent className="border-2 border-black">
                  {timeSortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={dateSort}
                onValueChange={(value) => setDateSort(value as DateSort)}
              >
                <SelectTrigger className="w-full sm:w-[200px] border-2 border-black shadow-[2px_2px_0_0_#000] hover:translate-y-[-2px] hover:translate-x-[-2px] hover:shadow-[3px_3px_0_0_#000] transition-all">
                  <SelectValue placeholder="Sort by date" />
                </SelectTrigger>
                <SelectContent className="border-2 border-black">
                  {dateSortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <WebsiteList
            websites={filteredAndSortedWebsites || []}
            isLoading={websitesLoading || categoriesLoading}
            isNewAddition={isNewAddition}
          />

          {websitesData && websitesData.totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="cursor-pointer"
                  />
                </PaginationItem>
                {[...Array(websitesData.totalPages)].map((_, i) => (
                  <PaginationItem key={i + 1}>
                    <PaginationLink
                      isActive={page === i + 1}
                      onClick={() => setPage(i + 1)}
                      className="cursor-pointer"
                    >
                      {i + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() =>
                      setPage((p) => Math.min(websitesData.totalPages, p + 1))
                    }
                    disabled={page === websitesData.totalPages}
                    className="cursor-pointer"
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </div>
      </main>

      <section className="border-t bg-[#94E8B4]/20 py-16 relative">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white p-8 rounded-none border-4 border-black shadow-[8px_8px_0_0_#000] mb-8">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold mb-2">
                  Found Another Time-Wasting Black Hole? 🕳️
                </h2>
                <p className="text-muted-foreground">
                  Help your fellow procrastinators discover new ways to avoid
                  productivity! Drop that URL below and spread the joy of not
                  doing actual work.
                </p>
              </div>
              <SuggestionForm />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t bg-white/50 py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white p-8 rounded-none border-4 border-black shadow-[8px_8px_0_0_#000]">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold mb-2">
                  Join the Procrastivolution! 🚀
                </h2>
                <p className="text-muted-foreground mb-4">
                  AI is going to replace you anyway, might as well stay updated on the latest ways to avoid work! No spam, just pure procrastination gold.
                </p>
                <form className="flex gap-2 max-w-md mx-auto" onSubmit={handleNewsletterSubmit}>
                  <Input
                    type="email"
                    placeholder="your@productivity-killer.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="border-2 border-black shadow-[2px_2px_0_0_#000] hover:shadow-[3px_3px_0_0_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all"
                  />
                  <Button
                    type="submit"
                    className="border-4 border-black bg-[#94E8B4] hover:bg-[#7BC496] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
                  >
                    Subscribe
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t bg-white/50">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          <p>Made with 😂 from Paris</p>
          <p>© 2024 La douceur du vendredi SAS</p>
        </div>
      </footer>

      <RandomWebsiteModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        website={selectedWebsite}
        category={categories?.find(c => c.id === selectedWebsite?.categoryId) ?? null}
        onConfirm={handleConfirmRandomWebsite}
      />
    </div>
  );
}