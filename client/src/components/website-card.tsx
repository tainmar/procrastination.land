import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { ChevronDown, ChevronUp, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/queryClient";

export default function WebsiteCard({ website }: { website: Website }) {
  const [votes, setVotes] = useState(() => {
    const stored = localStorage.getItem(`votes-${website.id}`);
    return stored ? JSON.parse(stored) : { up: false, down: false };
  });

  useEffect(() => {
    localStorage.setItem(`votes-${website.id}`, JSON.stringify(votes));
  }, [votes, website.id]);

  const handleClick = async () => {
    await apiRequest("POST", `/api/websites/${website.id}/click`);
    window.open(website.url, "_blank");
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex gap-4">
          <img
            src={website.favicon}
            alt={`${website.title} favicon`}
            className="w-8 h-8"
          />
          <div className="flex-1">
            <h3 className="font-semibold hover:text-primary cursor-pointer" onClick={handleClick}>
              {website.title}
            </h3>
            <p className="text-sm text-muted-foreground">{website.url}</p>
          </div>
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4" />
            <span className="text-sm">{website.timeEstimate}min</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">{website.description}</p>
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <span className="text-xs px-2 py-1 bg-secondary/10 rounded-full">
              {website.category}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => setVotes((v) => ({ ...v, up: !v.up, down: false }))}
            >
              <ChevronUp
                className={cn("h-4 w-4", votes.up && "text-primary")}
              />
            </Button>
            <span className="text-sm tabular-nums">
              {website.upvotes - website.downvotes}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => setVotes((v) => ({ ...v, down: !v.down, up: false }))}
            >
              <ChevronDown
                className={cn("h-4 w-4", votes.down && "text-destructive")}
              />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
