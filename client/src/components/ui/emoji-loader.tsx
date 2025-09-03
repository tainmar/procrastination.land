import { cn } from "@/lib/utils";

const ANIMAL_EMOJIS = ["🐱", "🐶", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵"];

interface EmojiLoaderProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function EmojiLoader({ size = "md", className }: EmojiLoaderProps) {
  const sizeClasses = {
    sm: "text-lg gap-1",
    md: "text-2xl gap-2", 
    lg: "text-4xl gap-3"
  };

  // Get 3 random animals for the dots
  const selectedAnimals = ANIMAL_EMOJIS.sort(() => Math.random() - 0.5).slice(0, 3);

  return (
    <div className={cn("flex items-center justify-center", sizeClasses[size], className)}>
      {selectedAnimals.map((animal, index) => (
        <span
          key={index}
          className="inline-block animate-spin"
          style={{
            animationDelay: `${index * 0.2}s`,
            animationDuration: "1s"
          }}
        >
          {animal}
        </span>
      ))}
    </div>
  );
}