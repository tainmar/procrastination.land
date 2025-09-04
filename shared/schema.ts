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
  title: text("title").notNull(),
  description: text("description").notNull(),
  categoryId: integer("category_id"), 
  timeEstimate: integer("time_estimate").notNull(),
  favicon: text("favicon").notNull(),
  clicks: integer("clicks").notNull().default(0),
  viewports: text("viewports").array().notNull().default(["mobile", "desktop"]),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  unsubscribedAt: timestamp("unsubscribed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertWebsiteSchema = createInsertSchema(websites)
  .pick({
    url: true,
    title: true,
    description: true,
    timeEstimate: true,
    categoryId: true,
    viewports: true,
  })
  .extend({
    url: z.string().transform(value => {
      if (!value.startsWith('http://') && !value.startsWith('https://')) {
        return `https://${value}`;
      }
      return value;
    }).pipe(z.string().url("Please enter a valid URL")),
    title: z.string().min(1, "Title is required"),
    description: z.string().min(1, "Description is required"),
    timeEstimate: z.number().int().min(5).max(240).default(15),
    categoryId: z.number().int().positive("Please select a category").nullable(),
    viewports: z.array(z.enum(["mobile", "desktop"])).min(1, "Please select at least one viewport").default(["mobile", "desktop"]),
  });

export const insertCategorySchema = createInsertSchema(categories);

export const insertContactSchema = createInsertSchema(contacts).pick({
  email: true,
}).extend({
  email: z.string().email("Please enter a valid email address"),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Website = typeof websites.$inferSelect;
export type InsertWebsite = z.infer<typeof insertWebsiteSchema>;
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export const defaultCategories = [
  { name: "Entertainment", color: "#FFB5E8" }, 
  { name: "Games", color: "#94E8B4" }, 
  { name: "Social Media", color: "#B5DEFF" }, 
  { name: "Learning", color: "#FFC8A2" }, 
  { name: "News", color: "#E8E8A6" }, 
  { name: "Other", color: "#D4A5FF" }, 
] as const;

export type SortOption = "quickie" | "marathon" | "newest" | "oldest";

export const sortOptions = [
  { value: "quickie", label: "🚽 Quick Toilet Break", category: "time" },
  { value: "marathon", label: "📺 Boss is on Vacation", category: "time" },
  { value: "newest", label: "✨ Latest Gems", category: "date" },
  { value: "oldest", label: "🏺 Classic Time-Wasters", category: "date" },
] as const;

export const sortOptionsGrouped = {
  time: sortOptions.filter(option => option.category === "time"),
  date: sortOptions.filter(option => option.category === "date"),
};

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
    viewports: true,
  })
  .extend({
    url: z.string().url("Please enter a valid URL"),
    categoryId: z.number().int().positive("Please select a category").nullable(),
    timeEstimate: z.number().int().min(5).max(240),
    viewports: z.array(z.enum(["mobile", "desktop"])).min(1, "Please select at least one viewport"),
  });