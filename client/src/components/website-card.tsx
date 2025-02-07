import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { ChevronDown, ChevronUp, MousePointer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useWebSocket } from "@/hooks/use-websocket";
import { Badge } from "@/components/ui/badge";

export default function WebsiteCard({ website: initialWebsite }: { website: Website }) {
  const [website, setWebsite] = useState(initialWebsite);
  const [votes, setVotes] = useState(() => {
    const stored = localStorage.getItem(`votes-${website.id}`);
    return stored ? JSON.parse(stored) : { up: false, down: false };
  });

  const { sendMessage } = useWebSocket((data) => {
    if (data.type === 'vote_update' && data.website.id === website.id) {
      setWebsite(data.website);
    }
  });

  useEffect(() => {
    localStorage.setItem(`votes-${website.id}`, JSON.stringify(votes));
  }, [votes, website.id]);

  const handleVote = (voteType: 'up' | 'down') => {
    sendMessage({
      type: 'vote',
      websiteId: website.id,
      voteType,
    });
    setVotes((prevVotes: { up: boolean; down: boolean }) => ({ 
      up: voteType === 'up' ? !prevVotes.up : false,
      down: voteType === 'down' ? !prevVotes.down : false
    }));
  };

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
            <h3 className="font-semibold">
              {website.title}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              ⏲️ {website.timeEstimate}min
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">{website.description}</p>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <Badge variant="secondary">
                {website.category}
              </Badge>
              <Badge variant="outline" className="gap-1">
                <MousePointer className="w-3 h-3" />
                {website.clicks} clicks
              </Badge>
            </div>
            <Button onClick={handleClick} variant="default" size="sm">
              Fuck Work!
            </Button>
          </div>
          <div className="flex items-center justify-between border-t pt-4">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => handleVote('up')}
              >
                <ChevronUp
                  className={cn("h-4 w-4", votes.up && "text-primary")}
                />
              </Button>
              <Badge variant="secondary">
                👍 {website.upvotes}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                👎 {website.downvotes}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => handleVote('down')}
              >
                <ChevronDown
                  className={cn("h-4 w-4", votes.down && "text-destructive")}
                />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}