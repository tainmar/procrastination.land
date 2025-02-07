import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { MousePointer } from "lucide-react";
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
    // Optimistic UI update
    setVotes((prevVotes: { up: boolean; down: boolean }) => {
      if (voteType === 'up') {
        return {
          up: !prevVotes.up,
          down: false // Remove downvote if exists
        };
      } else {
        return {
          up: false, // Remove upvote if exists
          down: !prevVotes.down
        };
      }
    });

    // Optimistically update the vote counts
    setWebsite(prev => {
      let upvoteDelta = 0;
      let downvoteDelta = 0;

      if (voteType === 'up') {
        // Remove downvote if exists
        if (votes.down) {
          downvoteDelta = -1;
        }
        // Toggle upvote
        upvoteDelta = votes.up ? -1 : 1;
      } else {
        // Remove upvote if exists
        if (votes.up) {
          upvoteDelta = -1;
        }
        // Toggle downvote
        downvoteDelta = votes.down ? -1 : 1;
      }

      return {
        ...prev,
        upvotes: prev.upvotes + upvoteDelta,
        downvotes: prev.downvotes + downvoteDelta
      };
    });

    sendMessage({
      type: 'vote',
      websiteId: website.id,
      voteType,
    });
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
          <Button onClick={handleClick} variant="default" size="sm">
            Fuck Work!
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">{website.description}</p>
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {website.category}
            </Badge>
            <Badge variant="outline" className="gap-1">
              ⏲️ {website.timeEstimate}min
            </Badge>
          </div>
          <div className="flex items-center justify-between border-t pt-4">
            <Badge
              variant="secondary"
              className={cn(
                "cursor-pointer transition-colors",
                votes.up && "bg-primary text-primary-foreground"
              )}
              onClick={() => handleVote('up')}
            >
              👍 {website.upvotes}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <MousePointer className="w-3 h-3" />
              {website.clicks} clicks
            </Badge>
            <Badge
              variant="secondary"
              className={cn(
                "cursor-pointer transition-colors",
                votes.down && "bg-destructive text-destructive-foreground"
              )}
              onClick={() => handleVote('down')}
            >
              👎 {website.downvotes}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}