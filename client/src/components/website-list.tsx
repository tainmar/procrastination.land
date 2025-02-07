import { Website } from "@shared/schema";
import WebsiteCard from "./website-card";
import { Loader2 } from "lucide-react";

type WebsiteListProps = {
  websites: Website[];
  isLoading: boolean;
};

export default function WebsiteList({ websites, isLoading }: WebsiteListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (websites.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No websites found. Try adjusting your filters or suggest a new one!
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {websites.map((website) => (
        <WebsiteCard key={website.id} website={website} />
      ))}
    </div>
  );
}