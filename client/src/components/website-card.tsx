import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Website } from "@shared/schema";
import { MousePointer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "wouter";

const DEFAULT_FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";

export default function WebsiteCard({ website }: { website: Website }) {
  const [faviconError, setFaviconError] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: categories } = useQuery({
    queryKey: ["/api/categories"],
  });

  const category = categories?.find(c => c.id === website.categoryId);

  const voteMutation = useMutation({
    mutationFn: async ({ id, type }: { id: number; type: 'up' | 'down' }) => {
      const response = await apiRequest("POST", `/api/websites/${id}/vote`, { type });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/websites"] });
    },
  });

  const handleVote = (type: 'up' | 'down') => {
    if (!user) {
      setShowLoginDialog(true);
      return;
    }
    voteMutation.mutate({ id: website.id, type });
  };

  const handleClick = async () => {
    await apiRequest("POST", `/api/websites/${website.id}/click`);
    window.open(website.url, "_blank");
  };

  // Get user's vote from local storage
  const getUserVote = () => {
    const votes = JSON.parse(localStorage.getItem('website_votes') || '{}');
    return votes[website.id];
  };

  // Save user's vote to local storage
  const saveUserVote = (type: 'up' | 'down' | null) => {
    const votes = JSON.parse(localStorage.getItem('website_votes') || '{}');
    if (type === null) {
      delete votes[website.id];
    } else {
      votes[website.id] = type;
    }
    localStorage.setItem('website_votes', JSON.stringify(votes));
  };

  const userVote = getUserVote();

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
                  variant={userVote === 'up' ? 'default' : 'secondary'}
                  className={cn(
                    "cursor-pointer select-none",
                    (voteMutation.isPending || userVote === 'down') && "opacity-50 cursor-not-allowed"
                  )}
                  onClick={() => {
                    if (!voteMutation.isPending && userVote !== 'down') {
                      if (userVote === 'up') {
                        saveUserVote(null);
                      } else {
                        saveUserVote('up');
                      }
                      handleVote('up');
                    }
                  }}
                >
                  👍 {website.upvotes}
                </Badge>
              </motion.div>
              <motion.div
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
              >
                <Badge
                  variant={userVote === 'down' ? 'default' : 'secondary'}
                  className={cn(
                    "cursor-pointer select-none",
                    (voteMutation.isPending || userVote === 'up') && "opacity-50 cursor-not-allowed"
                  )}
                  onClick={() => {
                    if (!voteMutation.isPending && userVote !== 'up') {
                      if (userVote === 'down') {
                        saveUserVote(null);
                      } else {
                        saveUserVote('down');
                      }
                      handleVote('down');
                    }
                  }}
                >
                  👎 {website.downvotes}
                </Badge>
              </motion.div>
            </div>
          </div>
        </div>
      </CardContent>

      <Dialog open={showLoginDialog} onOpenChange={setShowLoginDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-center">
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">🔐 Hey Procrastinator!</h2>
                <p className="text-lg font-normal">
                  Want to share your opinion on how useless this website is? 
                  <br />
                  <span className="text-primary">Log in</span> first - it's like a coffee break, but for your mouse clicks!
                </p>
                <Button asChild className="w-full" size="lg">
                  <Link href="/auth">Take a Break & Login</Link>
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </Card>
  );
}