import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { MousePointer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";

const DEFAULT_FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";

export default function WebsiteCard({ website }: { website: Website }) {
  const [faviconError, setFaviconError] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["/api/categories"],
  });

  const category = categories?.find(c => c.id === website.categoryId);

  const handleClick = async () => {
    await apiRequest("POST", `/api/websites/${website.id}/click`);
    window.open(website.url, "_blank");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
    >
      <Card className="hover:shadow-xl transition-all duration-300 bg-white/70 backdrop-blur-sm border-white/20">
        <CardHeader className="pb-3 px-4 pt-4">
          <div className="flex gap-3 items-center">
            <img
              src={faviconError ? DEFAULT_FAVICON : website.favicon}
              alt={`${website.title} favicon`}
              className="w-6 h-6"
              onError={() => setFaviconError(true)}
            />
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold truncate">
                {website.title}
              </h3>
              <p className="text-sm text-muted-foreground line-clamp-2">{website.description}</p>
            </div>
            <Button 
              onClick={handleClick} 
              variant="default" 
              size="sm" 
              className="shrink-0 bg-[#00FF8C] hover:bg-[#00CC70] shadow-[4px_4px_0_0_rgba(0,0,0,0.8)] hover:shadow-[6px_6px_0_0_rgba(0,0,0,0.8)] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
            >
              Fuck Work!
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0 px-4 pb-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              {category && (
                <Badge
                  variant="secondary"
                  style={{
                    backgroundColor: category.color,
                    color: 'white',
                  }}
                  className="shadow-sm"
                >
                  {category.name}
                </Badge>
              )}
              <Badge variant="outline" className="gap-1 shadow-sm">
                ⏲️ {website.timeEstimate}min
              </Badge>
            </div>
            <div className="flex items-center justify-between border-t pt-3">
              <Badge variant="outline" className="gap-1 shadow-sm">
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