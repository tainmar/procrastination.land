import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull(),
});

export const websites = pgTable("websites", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  email: text("email"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  categoryId: integer("category_id").notNull(),
  timeEstimate: integer("time_estimate").notNull(),
  favicon: text("favicon").notNull(),
  clicks: integer("clicks").notNull().default(0),
  approved: boolean("approved").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertWebsiteSchema = createInsertSchema(websites)
  .pick({
    url: true,
    email: true,
  })
  .extend({
    url: z.string().url("Please enter a valid URL"),
    email: z.string().email("Please enter a valid email").optional(),
  });

export const insertCategorySchema = createInsertSchema(categories);

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Website = typeof websites.$inferSelect;
export type InsertWebsite = z.infer<typeof insertWebsiteSchema>;
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;

export const defaultCategories = [
  { name: "Entertainment", color: "#FF00FF" }, // Fluorescent pink
  { name: "Games", color: "#00FF8C" }, // Fluorescent green (matches primary)
  { name: "Social Media", color: "#00FFFF" }, // Fluorescent cyan
  { name: "Learning", color: "#FF3366" }, // Fluorescent rose
  { name: "News", color: "#FFE700" }, // Fluorescent yellow
  { name: "Other", color: "#FF8800" }, // Fluorescent orange
] as const;

export type SortOption = "quickie" | "marathon";

export const sortOptions = [
  { value: "quickie", label: "🚽 Quick Toilet Break" },
  { value: "marathon", label: "📺 Boss is on Vacation" },
] as const;

export const timeEstimateEnum = [
  { label: "5 min", value: 5 },
  { label: "15 min", value: 15 },
  { label: "30 min", value: 30 },
  { label: "1 hour", value: 60 },
  { label: "2 hours", value: 120 },
  { label: "4 hours", value: 240 },
] as const;

export const updateWebsiteSchema = createInsertSchema(websites)
  .pick({
    url: true,
    title: true,
    description: true,
    categoryId: true,
    timeEstimate: true,
    approved: true,
  })
  .extend({
    url: z.string().url("Please enter a valid URL"),
    categoryId: z.number().int().positive("Please select a category"),
    timeEstimate: z.number().int().min(5).max(240),
  });