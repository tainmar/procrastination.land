import { useQuery } from "@tanstack/react-query";
import {
  Website,
  Category,
  SortOption,
  PaginatedResponse,
} from "@shared/schema";
import SuggestionForm from "@/components/suggestion-form";
import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import confetti from "canvas-confetti";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { addDays, isBefore } from "date-fns";
import WebsiteCard from "@/components/website-card";
import { Filter, ArrowUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useIsMobile } from "@/hooks/use-mobile";

// Define filter types
type TimeFilter = "quickie" | "marathon" | "none" | null;
type DateSort = "newest" | "oldest" | null;

export default function HomePage() {
  const [page, setPage] = useState(1);
  const [showFireworks, setShowFireworks] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("none");
  const [dateSort, setDateSort] = useState<DateSort>("newest");
  const [showUnvisitedOnly, setShowUnvisitedOnly] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  // Reset page to 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [selectedCategory, timeFilter, dateSort, showUnvisitedOnly, isMobile]);
  
  // Create query parameters based on filters
  const getQueryParams = () => {
    const params = new URLSearchParams();
    params.set('page', page.toString());
    params.set('per_page', '20');
    
    if (selectedCategory !== null) {
      params.set('category_id', selectedCategory.toString());
    }
    
    if (timeFilter && timeFilter !== 'none') {
      params.set('time_filter', timeFilter);
    }
    
    if (dateSort) {
      params.set('date_sort', dateSort);
    }
    
    if (showUnvisitedOnly) {
      params.set('show_unvisited_only', 'true');
      const visitedWebsites = JSON.parse(
        localStorage.getItem("visited_websites") || "[]"
      );
      if (visitedWebsites.length > 0) {
        params.set('visited_websites', JSON.stringify(visitedWebsites));
      }
    }
    
    // Add viewport filtering based on device type
    const viewport = isMobile ? 'mobile' : 'desktop';
    params.set('viewport', viewport);
    
    return params.toString();
  };
  
  const { data: websitesData, isLoading: websitesLoading } = useQuery<
    PaginatedResponse<Website>
  >({
    queryKey: ["/api/websites", page, selectedCategory, timeFilter, dateSort, showUnvisitedOnly, isMobile],
    queryFn: async () => {
      const params = getQueryParams();
      const response = await fetch(`/api/websites?${params}`);
      if (!response.ok) throw new Error('Failed to fetch websites');
      return response.json();
    },
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery<
    Category[]
  >({
    queryKey: ["/api/categories"],
  });

  // Query for all unvisited websites for the random button
  const { data: allUnvisitedWebsites } = useQuery<PaginatedResponse<Website>>({
    queryKey: ["/api/websites", "unvisited", isMobile],
    queryFn: async () => {
      const visitedWebsites = JSON.parse(
        localStorage.getItem("visited_websites") || "[]"
      );
      const params = new URLSearchParams();
      params.set('page', '1');
      params.set('per_page', '1000'); // Get a large number for random selection
      params.set('show_unvisited_only', 'true');
      
      // Add viewport filtering for random button too
      const viewport = isMobile ? 'mobile' : 'desktop';
      params.set('viewport', viewport);
      
      if (visitedWebsites.length > 0) {
        params.set('visited_websites', JSON.stringify(visitedWebsites));
      }
      
      const response = await fetch(`/api/websites?${params}`);
      if (!response.ok) throw new Error('Failed to fetch unvisited websites');
      return response.json();
    },
  });

  const getUnvisitedWebsites = () => {
    return allUnvisitedWebsites?.items || [];
  };

  const handleRandomWebsite = () => {
    const unvisitedWebsites = getUnvisitedWebsites();
    if (unvisitedWebsites.length > 0) {
      const randomWebsite =
        unvisitedWebsites[Math.floor(Math.random() * unvisitedWebsites.length)];

      // Show countdown toast
      toast({
        title: "Procrastination in 4 seconds...",
        description: "Prepare to waste time!",
        duration: 4000,
      });

      // Set a timeout to open the website after 4 seconds
      setTimeout(() => {
        // Open website in new tab
        window.open(randomWebsite.url, "_blank");

        // Mark as visited
        const visitedWebsites = JSON.parse(
          localStorage.getItem("visited_websites") || "[]",
        );
        localStorage.setItem(
          "visited_websites",
          JSON.stringify([...visitedWebsites, randomWebsite.id]),
        );

        // Update click count
        apiRequest("POST", `/api/websites/${randomWebsite.id}/click`);
      }, 4000);
    }
  };

  const isNewWebsite = (createdAt: string | Date) => {
    const oneWeekAgo = addDays(new Date(), -7);
    return isBefore(oneWeekAgo, new Date(createdAt));
  };
  
  // Function to trigger fireworks animation
  const startFireworks = () => {
    setShowFireworks(true);
    
    // Create full-screen fireworks
    const duration = 8 * 1000;
    const animationEnd = Date.now() + duration;
    let skew = 1;

    function randomInRange(min: number, max: number) {
      return Math.random() * (max - min) + min;
    }

    function launchFireworks() {
      const timeLeft = animationEnd - Date.now();
      const ticks = Math.max(200, 500 * (timeLeft / duration));
      skew = Math.max(0.8, skew - 0.001);

      confetti({
        particleCount: 3,
        startVelocity: 55,
        spread: 360,
        origin: {
          x: Math.random(),
          y: Math.random() - 0.2
        },
        colors: ['#FF9999', '#99FFFF', '#FFFF99', '#99FF99', '#FF99FF'],
        ticks: ticks,
        gravity: 1.2,
        scalar: 2.5,
        drift: 0,
        zIndex: 100
      });

      confetti({
        particleCount: 2,
        startVelocity: 45,
        spread: 80,
        origin: {
          x: randomInRange(0.1, 0.9),
          y: Math.random() - 0.2
        },
        colors: ['#FFD700', '#FFA500', '#FF4500', '#FF6347'],
        ticks: ticks,
        gravity: 1.2,
        scalar: 3,
        drift: 0,
        zIndex: 100
      });

      if (timeLeft > 0) {
        requestAnimationFrame(launchFireworks);
      } else {
        setTimeout(() => setShowFireworks(false), 2000);
      }
    }

    launchFireworks();
  };

  // Websites are now filtered and sorted on the server-side
  const displayWebsites = websitesData?.items || [];

  return (
    <div className="min-h-screen bg-[#f0f0f0] relative">
      {showFireworks && (
        <canvas
          ref={canvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-50"
        />
      )}
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-4 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 flex flex-col items-center"
        >
          <img
            src="/LOGO_Procrastination.png"
            alt="ProcrastiNation Logo"
            className="mx-auto mb-2 h-48"
          />
          <h2 className="text-2xl font-bold mb-6 text-black">
            Where productivity comes to die 💀
          </h2>

          <Button
            size="lg"
            onClick={handleRandomWebsite}
            className="text-lg border-4 border-black bg-[#94E8B4] hover:bg-[#7BC496] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200 touch-manipulation mb-8"
            disabled={getUnvisitedWebsites().length === 0}
          >
            🎲 Distract me from work!
          </Button>

          {getUnvisitedWebsites().length === 0 && (
            <p className="text-sm text-gray-500 mb-4">
              You've visited all websites! Time to touch some grass? 🌱
            </p>
          )}

          <div className="-rotate-2 bg-white p-8 rounded-none border-4 border-black shadow-[8px_8px_0_0_#000] max-w-2xl mx-auto">
            <div>
              <p className="text-muted-foreground mb-4">
                Leave us your email, we'll send new time wasters. Otherwise you
                will forget about us in 2 hours and start working again 😱
              </p>
              <div className="newsletter-form-container">
                <form
                  className="newsletter-form"
                  action="https://app.loops.so/api/newsletter-form/cm8hts0hw0hi03z5o56lx22po"
                  method="POST"
                  onSubmit={(e) => {
                    e.preventDefault();
                    // Store references to DOM elements before async operations
                    const form = e.currentTarget;
                    const formContainer = form.parentElement;
                    const emailInput = form.querySelector("input[name='email']") as HTMLInputElement;
                    const email = emailInput.value;
                    const formBody = "userGroup=&mailingLists=&email=" + encodeURIComponent(email);
                    
                    fetch(form.action, {
                      method: "POST",
                      body: formBody,
                      headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                      },
                    })
                      .then(async (res) => {
                        const data = await res.json();
                        if (res.ok) {
                          // Show success message
                          const successDiv = formContainer?.querySelector(".newsletter-success") as HTMLElement;
                          if (successDiv) {
                            successDiv.style.display = "flex";
                          }
                          
                          // Reset the form
                          form.reset();
                          
                          // Hide form input and show confirmation
                          const formInput = form.querySelector(".newsletter-form-input") as HTMLElement;
                          const submitButton = form.querySelector(".newsletter-form-button") as HTMLElement;
                          if (formInput) formInput.style.display = "none";
                          if (submitButton) submitButton.style.display = "none";
                          
                          // Show back button
                          const backButton = formContainer?.querySelector(".newsletter-back-button") as HTMLElement;
                          if (backButton) backButton.style.display = "block";
                          
                          // Launch fireworks!
                          startFireworks();
                        } else {
                          // Show error in the error container
                          const errorDiv = formContainer?.querySelector(".newsletter-error") as HTMLElement;
                          const errorMsg = formContainer?.querySelector(".newsletter-error-message") as HTMLElement;
                          if (errorDiv) errorDiv.style.display = "flex";
                          if (errorMsg) errorMsg.innerText = data.message || res.statusText || "Something went wrong";
                        }
                      })
                      .catch((error) => {
                        // Show error in the error container
                        const errorDiv = formContainer?.querySelector(".newsletter-error") as HTMLElement;
                        const errorMsg = formContainer?.querySelector(".newsletter-error-message") as HTMLElement;
                        if (errorDiv) errorDiv.style.display = "flex";
                        if (errorMsg) errorMsg.innerText = error.message || "Something went wrong";
                      });
                  }}
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <input
                    className="newsletter-form-input"
                    name="email"
                    type="email"
                    placeholder="we-will-never-spam-or-sell@your-email.ai"
                    required
                    style={{
                      fontFamily: "Inter, sans-serif",
                      color: "rgb(0, 0, 0)",
                      fontSize: "14px",
                      minWidth: "100%",
                      background: "rgb(255, 255, 255)",
                      border: "2px solid black",
                      boxSizing: "border-box",
                      boxShadow: "2px 2px 0 0 #000",
                      borderRadius: "6px",
                      padding: "8px 12px",
                      transition: "all 0.2s",
                    }}
                  />
                  <button
                    type="submit"
                    className="newsletter-form-button"
                    style={{
                      background: "#94E8B4",
                      fontSize: "14px",
                      minWidth: "100%",
                      color: "black",
                      fontFamily: "Inter, sans-serif",
                      display: "flex",
                      whiteSpace: "nowrap",
                      height: "38px",
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      padding: "9px 17px",
                      boxShadow: "4px 4px 0 0 #000",
                      borderRadius: "6px",
                      textAlign: "center",
                      fontStyle: "normal",
                      fontWeight: 500,
                      lineHeight: "20px",
                      border: "4px solid black",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.background = "#7BC496";
                      e.currentTarget.style.transform = "translate(-2px, -2px)";
                      e.currentTarget.style.boxShadow = "6px 6px 0 0 #000";
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.background = "#94E8B4";
                      e.currentTarget.style.transform = "none";
                      e.currentTarget.style.boxShadow = "4px 4px 0 0 #000";
                    }}
                  >
                    🚀 I want 2 gems every week
                  </button>
                  <button
                    type="button"
                    className="newsletter-loading-button"
                    style={{
                      background: "#94E8B4",
                      fontSize: "14px",
                      color: "black",
                      fontFamily: "Inter, sans-serif",
                      display: "none",
                      width: "auto",
                      minWidth: "fit-content",
                      height: "38px",
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      padding: "9px 17px",
                      boxShadow: "4px 4px 0 0 #000",
                      borderRadius: "6px",
                      textAlign: "center",
                      fontStyle: "normal",
                      fontWeight: 500,
                      lineHeight: "20px",
                      border: "4px solid black",
                    }}
                  >
                    Please wait...
                  </button>
                </form>
                <div
                  className="newsletter-success"
                  style={{
                    display: "none",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    marginTop: "10px",
                  }}
                >
                  <p
                    className="newsletter-success-message"
                    style={{
                      fontFamily: "Inter, sans-serif",
                      color: "rgb(0, 0, 0)",
                      fontSize: "14px",
                    }}
                  >
                    See you soon baby!
                  </p>
                </div>
                <div
                  className="newsletter-error"
                  style={{
                    display: "none",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    marginTop: "10px",
                  }}
                >
                  <p
                    className="newsletter-error-message"
                    style={{
                      fontFamily: "Inter, sans-serif",
                      color: "rgb(185, 28, 28)",
                      fontSize: "14px",
                    }}
                  >
                    Oops! Something went wrong, please try again
                  </p>
                </div>
                <button
                  className="newsletter-back-button"
                  type="button"
                  style={{
                    color: "#6b7280",
                    font: "14px Inter, sans-serif",
                    margin: "10px auto",
                    textAlign: "center",
                    display: "none",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    // Reset the form state
                    const container = e.currentTarget.parentElement;
                    if (container) {
                      const formInput = container.querySelector(".newsletter-form-input") as HTMLElement;
                      const success = container.querySelector(".newsletter-success") as HTMLElement;
                      const errorContainer = container.querySelector(".newsletter-error") as HTMLElement;
                      const submitButton = container.querySelector(".newsletter-form-button") as HTMLElement;
                      const backButton = e.currentTarget;
                      
                      if (success) success.style.display = "none";
                      if (errorContainer) errorContainer.style.display = "none";
                      if (backButton) backButton.style.display = "none";
                      if (formInput) formInput.style.display = "block";
                      if (submitButton) submitButton.style.display = "flex";
                    }
                  }}
                  onMouseOut={(e) =>
                    (e.currentTarget.style.textDecoration = "none")
                  }
                  onMouseOver={(e) =>
                    (e.currentTarget.style.textDecoration = "underline")
                  }
                >
                  Back
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10"
        >
          <Button
            variant="outline"
            size="lg"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.scrollTo({ top: window.innerHeight, behavior: "smooth" });
            }}
            className="border-4 border-black bg-white text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200 touch-manipulation"
          >
            👇 F**k work
          </Button>
        </motion.div>
      </section>

      <main className="container mx-auto px-4 py-16 bg-white/50 backdrop-blur-sm rounded-t-3xl -mt-8 relative z-20">
        <div className="space-y-6">
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 flex-wrap items-center">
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

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-4">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className={`border-2 border-black shadow-[2px_2px_0_0_#000] hover:shadow-[3px_3px_0_0_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all ${timeFilter !== "none" ? "bg-primary/20" : ""}`}
                      title="Filter by time"
                    >
                      <Filter className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 border-2 border-black p-4">
                    <RadioGroup
                      value={timeFilter || undefined}
                      onValueChange={(value) =>
                        setTimeFilter(value as TimeFilter)
                      }
                      className="gap-3"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="none" id="none" />
                        <Label htmlFor="none">🤷 F**k filters</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="quickie" id="quickie" />
                        <Label htmlFor="quickie">🚽 Quick toilet break</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="marathon" id="marathon" />
                        <Label htmlFor="marathon">🏖️ Boss is in vacation</Label>
                      </div>
                    </RadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="border-2 border-black shadow-[2px_2px_0_0_#000] hover:shadow-[3px_3px_0_0_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all bg-primary/20"
                      title="Sort by date"
                    >
                      <ArrowUpDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 border-2 border-black p-4">
                    <RadioGroup
                      value={dateSort || undefined}
                      onValueChange={(value) => setDateSort(value as DateSort)}
                      className="gap-3"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="newest" id="newest" />
                        <Label htmlFor="newest">
                          🆕 Latest Productivity Killers
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="oldest" id="oldest" />
                        <Label htmlFor="oldest">👴 Old Time Wasters</Label>
                      </div>
                    </RadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Switch
                  id="unvisited"
                  checked={showUnvisitedOnly}
                  onCheckedChange={setShowUnvisitedOnly}
                  className="data-[state=checked]:bg-primary"
                />
                <Label
                  htmlFor="unvisited"
                  className="text-sm cursor-pointer whitespace-nowrap"
                >
                  🌟 Virgin Procrastinator Mode
                </Label>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {displayWebsites?.map((website) => (
              <div key={website.id} className="relative">
                {isNewWebsite(website.createdAt) && (
                  <Badge className="absolute -top-2 -right-2 z-10 bg-pink-300 text-black border-2 border-black animate-bounce">
                    🆕 Fresh!
                  </Badge>
                )}
                <WebsiteCard
                  website={website}
                  category={categories?.find(
                    (c) => c.id === website.categoryId,
                  )}
                />
              </div>
            ))}
          </div>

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
                  AI is going to replace you anyway, might as well stay updated
                  on the latest ways to avoid work! No spam, just pure
                  procrastination gold.
                </p>
                <div className="newsletter-form-container">
                  <form
                    className="newsletter-form"
                    action="https://app.loops.so/api/newsletter-form/cm8hts0hw0hi03z5o56lx22po"
                    method="POST"
                    onSubmit={(e) => {
                      e.preventDefault();
                      // Store references to DOM elements before async operations
                      const form = e.currentTarget;
                      const formContainer = form.parentElement;
                      const emailInput = form.querySelector("input[name='email']") as HTMLInputElement;
                      const email = emailInput.value;
                      const formBody = "userGroup=&mailingLists=&email=" + encodeURIComponent(email);
                      
                      fetch(form.action, {
                        method: "POST",
                        body: formBody,
                        headers: {
                          "Content-Type": "application/x-www-form-urlencoded",
                        },
                      })
                        .then(async (res) => {
                          const data = await res.json();
                          if (res.ok) {
                            // Show success message
                            const successDiv = formContainer?.querySelector(".newsletter-success") as HTMLElement;
                            if (successDiv) {
                              successDiv.style.display = "flex";
                            }
                            
                            // Reset the form
                            form.reset();
                            
                            // Hide form input and show confirmation
                            const formInput = form.querySelector(".newsletter-form-input") as HTMLElement;
                            const submitButton = form.querySelector(".newsletter-form-button") as HTMLElement;
                            if (formInput) formInput.style.display = "none";
                            if (submitButton) submitButton.style.display = "none";
                            
                            // Show back button
                            const backButton = formContainer?.querySelector(".newsletter-back-button") as HTMLElement;
                            if (backButton) backButton.style.display = "block";
                            
                            // Launch fireworks!
                            startFireworks();
                          } else {
                            // Show error in the error container
                            const errorDiv = formContainer?.querySelector(".newsletter-error") as HTMLElement;
                            const errorMsg = formContainer?.querySelector(".newsletter-error-message") as HTMLElement;
                            if (errorDiv) errorDiv.style.display = "flex";
                            if (errorMsg) errorMsg.innerText = data.message || res.statusText || "Something went wrong";
                          }
                        })
                        .catch((error) => {
                          // Show error in the error container
                          const errorDiv = formContainer?.querySelector(".newsletter-error") as HTMLElement;
                          const errorMsg = formContainer?.querySelector(".newsletter-error-message") as HTMLElement;
                          if (errorDiv) errorDiv.style.display = "flex";
                          if (errorMsg) errorMsg.innerText = error.message || "Something went wrong";
                        });
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "100%",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <input
                      className="newsletter-form-input"
                      name="email"
                      type="email"
                      placeholder="coucou@fckwrk.ai"
                      required
                      style={{
                        fontFamily: "Inter, sans-serif",
                        color: "rgb(0, 0, 0)",
                        fontSize: "14px",
                        minWidth: "100%",
                        background: "rgb(255, 255, 255)",
                        border: "2px solid black",
                        boxSizing: "border-box",
                        boxShadow: "2px 2px 0 0 #000",
                        borderRadius: "6px",
                        padding: "8px 12px",
                        transition: "all 0.2s",
                      }}
                    />
                    <button
                      type="submit"
                      className="newsletter-form-button"
                      style={{
                        background: "#94E8B4",
                        fontSize: "14px",
                        minWidth: "100%",
                        color: "black",
                        fontFamily: "Inter, sans-serif",
                        display: "flex",
                        whiteSpace: "nowrap",
                        height: "38px",
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "row",
                        padding: "9px 17px",
                        boxShadow: "4px 4px 0 0 #000",
                        borderRadius: "6px",
                        textAlign: "center",
                        fontStyle: "normal",
                        fontWeight: 500,
                        lineHeight: "20px",
                        border: "4px solid black",
                        cursor: "pointer",
                        transition: "all 0.2s",
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.background = "#7BC496";
                        e.currentTarget.style.transform =
                          "translate(-2px, -2px)";
                        e.currentTarget.style.boxShadow = "6px 6px 0 0 #000";
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.background = "#94E8B4";
                        e.currentTarget.style.transform = "none";
                        e.currentTarget.style.boxShadow = "4px 4px 0 0 #000";
                      }}
                    >
                      🚀 I want weekly gems
                    </button>
                    <button
                      type="button"
                      className="newsletter-loading-button"
                      style={{
                        background: "#94E8B4",
                        fontSize: "14px",
                        color: "black",
                        fontFamily: "Inter, sans-serif",
                        display: "none",
                        width: "auto",
                        minWidth: "fit-content",
                        whiteSpace: "nowrap",
                        height: "38px",
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "row",
                        padding: "9px 17px",
                        boxShadow: "4px 4px 0 0 #000",
                        borderRadius: "6px",
                        textAlign: "center",
                        fontStyle: "normal",
                        fontWeight: 500,
                        lineHeight: "20px",
                        border: "4px solid black",
                        cursor: "pointer",
                      }}
                    >
                      Please wait...
                    </button>
                  </form>
                  <div
                    className="newsletter-success"
                    style={{
                      display: "none",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "100%",
                      marginTop: "10px",
                    }}
                  >
                    <p
                      className="newsletter-success-message"
                      style={{
                        fontFamily: "Inter, sans-serif",
                        color: "rgb(0, 0, 0)",
                        fontSize: "14px",
                      }}
                    >
                      See you soon baby!
                    </p>
                  </div>
                  <div
                    className="newsletter-error"
                    style={{
                      display: "none",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "100%",
                      marginTop: "10px",
                    }}
                  >
                    <p
                      className="newsletter-error-message"
                      style={{
                        fontFamily: "Inter, sans-serif",
                        color: "rgb(185, 28, 28)",
                        fontSize: "14px",
                      }}
                    >
                      Oops! Something went wrong, please try again
                    </p>
                  </div>
                  <button
                    className="newsletter-back-button"
                    type="button"
                    style={{
                      color: "#6b7280",
                      font: "14px Inter, sans-serif",
                      margin: "10px auto",
                      textAlign: "center",
                      display: "none",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                    }}
                    onClick={(e) => {
                      // Reset the form state
                      const container = e.currentTarget.parentElement;
                      if (container) {
                        const formInput = container.querySelector(".newsletter-form-input") as HTMLElement;
                        const success = container.querySelector(".newsletter-success") as HTMLElement;
                        const errorContainer = container.querySelector(".newsletter-error") as HTMLElement;
                        const submitButton = container.querySelector(".newsletter-form-button") as HTMLElement;
                        const backButton = e.currentTarget;
                        
                        if (success) success.style.display = "none";
                        if (errorContainer) errorContainer.style.display = "none";
                        if (backButton) backButton.style.display = "none";
                        if (formInput) formInput.style.display = "block";
                        if (submitButton) submitButton.style.display = "flex";
                      }
                    }}
                    onMouseOut={(e) =>
                      (e.currentTarget.style.textDecoration = "none")
                    }
                    onMouseOver={(e) =>
                      (e.currentTarget.style.textDecoration = "underline")
                    }
                  >
                    ← Back
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t bg-white/50">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          <p>Made with 😂 from Paris by professional (real) procrastinators</p>
          <p>© 2024 La douceur du vendredi SAS</p>
        </div>
      </footer>
    </div>
  );
}
