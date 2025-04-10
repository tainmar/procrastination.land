import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface EntranceModalProps {
  onProceed: () => void;
}

export function EntranceModal({ onProceed }: EntranceModalProps) {
  const [open, setOpen] = useState(true);
  const [isBlocked, setIsBlocked] = useState(false);

  // Function to handle when user says they like working
  const handleLikeWork = () => {
    setIsBlocked(true);
  };

  // Function to handle when user says they don't like working
  const handleDislikeWork = () => {
    setOpen(false);
    onProceed();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-center">Before you continue...</DialogTitle>
          <DialogDescription className="text-center pt-4 pb-2">
            {isBlocked ? (
              <div className="space-y-4">
                <p className="text-red-500 font-bold text-lg">Access Denied!</p>
                <p>This website is for procrastinators only. People who like working are not allowed.</p>
                <p className="text-sm italic">Please come back when you're ready to waste time properly.</p>
              </div>
            ) : (
              <p className="text-lg">Do you like working?</p>
            )}
          </DialogDescription>
        </DialogHeader>
        
        {!isBlocked && (
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-2">
            <Button onClick={handleLikeWork} variant="outline" className="flex-1">
              Yes, I love working
            </Button>
            <Button onClick={handleDislikeWork} className="flex-1">
              No, I hate it
            </Button>
          </div>
        )}
        
        {isBlocked && (
          <div className="flex justify-center mt-2">
            <Button onClick={() => window.location.href = "https://www.google.com/search?q=how+to+be+productive"} variant="destructive">
              Exit
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}