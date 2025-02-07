import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { MousePointer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useWebSocket } from "@/hooks/use-websocket";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";

export default function WebsiteCard({ website: initialWebsite }: { website: Website }) {
  const [website, setWebsite] = useState(initialWebsite);
  const [votes, setVotes] = useState(() => {
    const stored = localStorage.getItem(`votes-${website.id}`);
    return stored ? JSON.parse(stored) : { up: false, down: false };
  });

  const { data: categories } = useQuery({
    queryKey: ["/api/categories"],
  });

  const category = categories?.find(c => c.id === website.categoryId);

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
      if (voteType === 'up' && prevVotes.up) {
        // Remove upvote
        return { ...prevVotes, up: false };
      } else if (voteType === 'down' && prevVotes.down) {
        // Remove downvote
        return { ...prevVotes, down: false };
      } else if (voteType === 'up') {
        // Add upvote, remove downvote
        return { up: true, down: false };
      } else {
        // Add downvote, remove upvote
        return { up: false, down: true };
      }
    });

    // Optimistically update the vote counts
    setWebsite(prev => {
      let upvoteDelta = 0;
      let downvoteDelta = 0;

      if (voteType === 'up') {
        if (votes.up) {
          // Remove upvote
          upvoteDelta = -1;
        } else {
          // Add upvote and remove downvote if exists
          upvoteDelta = 1;
          if (votes.down) {
            downvoteDelta = -1;
          }
        }
      } else {
        if (votes.down) {
          // Remove downvote
          downvoteDelta = -1;
        } else {
          // Add downvote and remove upvote if exists
          downvoteDelta = 1;
          if (votes.up) {
            upvoteDelta = -1;
          }
        }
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
            {category && (
              <Badge
                variant="secondary"
                style={{
                  backgroundColor: category.color,
                  color: 'white',
                }}
              >
                {category.name}
              </Badge>
            )}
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