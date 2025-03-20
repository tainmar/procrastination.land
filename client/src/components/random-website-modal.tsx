import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Website, Category } from "@shared/schema";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

interface RandomWebsiteModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  website: Website | null;
  category: Category | null;
  onConfirm: () => void;
}

export function RandomWebsiteModal({
  isOpen,
  onOpenChange,
  website,
  category,
  onConfirm,
}: RandomWebsiteModalProps) {
  const [countdown, setCountdown] = useState(4);

  useEffect(() => {
    if (isOpen && countdown > 0) {
      const timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);

      return () => clearInterval(timer);
    } else if (countdown === 0) {
      onConfirm();
    }
  }, [isOpen, countdown, onConfirm]);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(4);
    }
  }, [isOpen]);

  if (!website || !category) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="border-4 border-black shadow-[8px_8px_0_0_#000]">
        <DialogHeader>
          <DialogTitle className="text-2xl">🎲 Random Website Selected!</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-xl font-bold mb-2">{website.title}</h3>
            <p className="text-muted-foreground">{website.description}</p>
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <Badge
              variant="secondary"
              style={{
                backgroundColor: category.color,
                color: 'black',
                border: '2px solid black',
              }}
              className="shadow-[2px_2px_0_0_#000]"
            >
              {category.name}
            </Badge>
            <Badge 
              variant="outline" 
              className="gap-1 border-2 border-black shadow-[2px_2px_0_0_#000]"
            >
              ⏲️ {website.timeEstimate}min
            </Badge>
          </div>
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Warning: You're about to waste {website.timeEstimate} minutes of your precious life!
            </p>
            {countdown > 0 ? (
              <Button disabled className="w-full touch-manipulation">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                <span className="countdown-text">Opening in {countdown} seconds...</span>
              </Button>
            ) : (
              <Button onClick={onConfirm} className="w-full touch-manipulation">
                Let's procrastinate! 🎉
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}