import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website, Category } from "@shared/schema";
import { MousePointer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";

const DEFAULT_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";

interface WebsiteCardProps {
  website: Website;
  category?: Category;
}

export default function WebsiteCard({ website, category }: WebsiteCardProps) {
  const [faviconError, setFaviconError] = useState(false);

  // Fetch categories only if category prop is not provided
  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ["/api/categories"],
    enabled: !category,
  });

  // Use provided category or find it from the fetched categories
  const displayCategory = category || categories.find((c) => c.id === website.categoryId);

  const handleClick = async (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault(); // Prevent any default behavior
    e.stopPropagation(); // Stop event bubbling

    // Open new window immediately to bypass mobile popup blockers
    const newWindow = window.open(website.url, "_blank");

    // Record the visit in localStorage
    const visitedWebsites = JSON.parse(
      localStorage.getItem("visited_websites") || "[]",
    );
    if (!visitedWebsites.includes(website.id)) {
      localStorage.setItem(
        "visited_websites",
        JSON.stringify([...visitedWebsites, website.id]),
      );
    }

    // Update click count
    await apiRequest("POST", `/api/websites/${website.id}/click`);
    // Invalidate the websites query to refresh the data
    queryClient.invalidateQueries({ queryKey: ["/api/websites"] });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
      className="transform rotate-1"
    >
      <Card
        className="border-4 border-black shadow-[8px_8px_0_0_#000] hover:shadow-[12px_12px_0_0_#000] transition-all duration-300 bg-white cursor-pointer touch-manipulation"
        onClick={handleClick}
      >
        <CardHeader className="pb-3 px-4 pt-4">
          <div className="flex flex-col gap-3">
            <div className="flex gap-3 items-center">
              <div className="relative">
                <img
                  src={faviconError ? DEFAULT_FAVICON : website.favicon}
                  alt={`${website.title} favicon`}
                  className="w-6 h-6 border-2 border-black p-1"
                  onError={() => setFaviconError(true)}
                />
                {JSON.parse(
                  localStorage.getItem("visited_websites") || "[]",
                ).includes(website.id) && (
                  <Badge className="absolute -top-2 -right-2 h-4 w-4 p-0 flex items-center justify-center bg-green-500 border-2 border-black">
                    ✓
                  </Badge>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold truncate">{website.title}</h3>
              </div>
              <Button
                onClick={handleClick}
                variant="default"
                size="sm"
                className="shrink-0 border-4 border-black bg-[#94E8B4] hover:bg-[#7BC496] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200 touch-manipulation"
              >
                Fuck Work!
              </Button>
            </div>
            
            <div className="w-full">
              <p className="text-sm text-gray-600">
                {website.description}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0 px-4 pb-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              {displayCategory && (
                <Badge
                  variant="secondary"
                  style={{
                    backgroundColor: displayCategory.color,
                    color: "black",
                    border: "2px solid black",
                  }}
                  className="shadow-[2px_2px_0_0_#000]"
                >
                  {displayCategory.name}
                </Badge>
              )}
              <Badge
                variant="outline"
                className="gap-1 border-2 border-black shadow-[2px_2px_0_0_#000]"
              >
                ⏲️ {website.timeEstimate}min
              </Badge>
            </div>
            <div className="flex items-center justify-between border-t-2 border-black pt-3">
              <Badge
                variant="outline"
                className="gap-1 border-2 border-black shadow-[2px_2px_0_0_#000]"
              >
                <MousePointer className="w-3 h-3" />
                {website.clicks} clicks
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
