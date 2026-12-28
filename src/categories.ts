export const CATEGORIES = {
  Game: { emoji: "🎮", color: "#94E8B4" },
  Hypnotizer: { emoji: "🌀", color: "#D4A5FF" },
  Information: { emoji: "🔎", color: "#B5DEFF" },
  Music: { emoji: "🎹", color: "#FFB5E8" },
  "Social classification": { emoji: "🧬", color: "#FFC8A2" },
  Business: { emoji: "💼", color: "#E8E8A6" },
  Education: { emoji: "🎓", color: "#A5E8E0" },
  Reading: { emoji: "📖", color: "#F5C6C6" },
  LOVE: { emoji: "💘", color: "#FF9AA2" },
  Other: { emoji: "🗑️", color: "#DADADA" },
} as const;

export type Category = keyof typeof CATEGORIES;
