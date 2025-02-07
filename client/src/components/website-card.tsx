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
import { motion, AnimatePresence } from "framer-motion";

const DEFAULT_FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";

export default function WebsiteCard({ website: initialWebsite }: { website: Website }) {
  const [website, setWebsite] = useState(initialWebsite);
  const [votes, setVotes] = useState(() => {
    const stored = localStorage.getItem(`votes-${website.id}`);
    return stored ? JSON.parse(stored) : { up: false, down: false };
  });
  const [faviconError, setFaviconError] = useState(false);
  const [isVoting, setIsVoting] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["/api/categories"],
  });

  const category = categories?.find(c => c.id === website.categoryId);

  const { sendMessage, isConnected } = useWebSocket((data) => {
    if (data.type === 'vote_update' && data.website.id === website.id) {
      setWebsite(data.website);
      setIsVoting(false);
    }
  });

  useEffect(() => {
    localStorage.setItem(`votes-${website.id}`, JSON.stringify(votes));
  }, [votes, website.id]);

  const handleVote = (voteType: 'up' | 'down') => {
    if (!isConnected || isVoting) return;

    setIsVoting(true);
    setVotes((prevVotes: { up: boolean; down: boolean }) => {
      if (voteType === 'up' && prevVotes.up) {
        return { ...prevVotes, up: false };
      } else if (voteType === 'down' && prevVotes.down) {
        return { ...prevVotes, down: false };
      } else if (voteType === 'up') {
        return { up: true, down: false };
      } else {
        return { up: false, down: true };
      }
    });

    setWebsite(prev => {
      let upvoteDelta = 0;
      let downvoteDelta = 0;

      if (voteType === 'up') {
        if (votes.up) {
          upvoteDelta = -1;
        } else {
          upvoteDelta = 1;
          if (votes.down) {
            downvoteDelta = -1;
          }
        }
      } else {
        if (votes.down) {
          downvoteDelta = -1;
        } else {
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
    <Card className="hover:shadow-lg transition-shadow">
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
          <Button onClick={handleClick} variant="default" size="sm" className="shrink-0">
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
              >
                {category.name}
              </Badge>
            )}
            <Badge variant="outline" className="gap-1">
              ⏲️ {website.timeEstimate}min
            </Badge>
          </div>
          <div className="flex items-center justify-between border-t pt-3">
            <Badge variant="outline" className="gap-1">
              <MousePointer className="w-3 h-3" />
              {website.clicks} clicks
            </Badge>
            <div className="flex gap-2">
              <motion.div
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
              >
                <Badge
                  variant="secondary"
                  className={cn(
                    "cursor-pointer transition-colors duration-200",
                    !isConnected && "opacity-50 cursor-not-allowed",
                    votes.up && "bg-primary text-primary-foreground"
                  )}
                  onClick={() => handleVote('up')}
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={website.upvotes}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                    >
                      👍 {website.upvotes}
                    </motion.span>
                  </AnimatePresence>
                </Badge>
              </motion.div>
              <motion.div
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
              >
                <Badge
                  variant="secondary"
                  className={cn(
                    "cursor-pointer transition-colors duration-200",
                    !isConnected && "opacity-50 cursor-not-allowed",
                    votes.down && "bg-destructive text-destructive-foreground"
                  )}
                  onClick={() => handleVote('down')}
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={website.downvotes}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                    >
                      👎 {website.downvotes}
                    </motion.span>
                  </AnimatePresence>
                </Badge>
              </motion.div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}