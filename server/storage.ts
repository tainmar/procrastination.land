import { users, websites, categories, newsletters, User, Website, InsertUser, InsertWebsite, Category, InsertCategory, Newsletter, InsertNewsletter } from "@shared/schema";
import session from "express-session";
import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getWebsites(page?: number, perPage?: number): Promise<PaginatedResult<Website>>;
  getWebsite(id: number): Promise<Website | undefined>;
  createWebsite(website: InsertWebsite & { 
    title: string;
    description: string;
    categoryId: number;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website>;
  updateWebsite(id: number, website: Partial<Website>): Promise<Website>;
  deleteWebsite(id: number): Promise<void>;

  getCategories(): Promise<Category[]>;
  getCategory(id: number): Promise<Category | undefined>;
  getCategoryByName(name: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: number, category: Partial<Category>): Promise<Category>;
  deleteCategory(id: number): Promise<void>;

  getNewsletters(page?: number, perPage?: number): Promise<PaginatedResult<Newsletter>>;
  createNewsletter(newsletter: InsertNewsletter): Promise<Newsletter>;
  deleteNewsletter(id: number): Promise<void>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getWebsites(page: number = 1, perPage: number = 20): Promise<PaginatedResult<Website>> {
    const offset = (page - 1) * perPage;

    const items = await db
      .select()
      .from(websites)
      .limit(perPage)
      .offset(offset)
      .orderBy(desc(websites.createdAt));

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(websites);

    const total = Number(count);
    const totalPages = Math.ceil(total / perPage);

    return {
      items,
      total,
      page,
      perPage,
      totalPages,
    };
  }

  async getWebsite(id: number): Promise<Website | undefined> {
    const [website] = await db
      .select()
      .from(websites)
      .where(eq(websites.id, id));
    return website;
  }

  async createWebsite(data: InsertWebsite & {
    title: string;
    description: string;
    categoryId: number;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website> {
    const [website] = await db
      .insert(websites)
      .values({
        ...data,
        clicks: 0,
        approved: false,
        createdAt: new Date(),
      })
      .returning();
    return website;
  }

  async updateWebsite(id: number, update: Partial<Website>): Promise<Website> {
    const [website] = await db
      .update(websites)
      .set(update)
      .where(eq(websites.id, id))
      .returning();
    if (!website) {
      throw new Error("Website not found");
    }
    return website;
  }

  async deleteWebsite(id: number): Promise<void> {
    await db.delete(websites).where(eq(websites.id, id));
  }

  async getCategories(): Promise<Category[]> {
    return await db.select().from(categories);
  }

  async getCategory(id: number): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id));
    return category;
  }

  async getCategoryByName(name: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.name, name));
    return category;
  }

  async createCategory(insertCategory: InsertCategory): Promise<Category> {
    const [category] = await db
      .insert(categories)
      .values(insertCategory)
      .returning();
    return category;
  }

  async updateCategory(id: number, update: Partial<Category>): Promise<Category> {
    const [category] = await db
      .update(categories)
      .set(update)
      .where(eq(categories.id, id))
      .returning();
    if (!category) {
      throw new Error("Category not found");
    }
    return category;
  }

  async deleteCategory(id: number): Promise<void> {
    await db.delete(categories).where(eq(categories.id, id));
  }

  async getNewsletters(page: number = 1, perPage: number = 20): Promise<PaginatedResult<Newsletter>> {
    const offset = (page - 1) * perPage;

    const items = await db
      .select()
      .from(newsletters)
      .limit(perPage)
      .offset(offset)
      .orderBy(desc(newsletters.createdAt));

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(newsletters);

    const total = Number(count);
    const totalPages = Math.ceil(total / perPage);

    return {
      items,
      total,
      page,
      perPage,
      totalPages,
    };
  }

  async createNewsletter(insertNewsletter: InsertNewsletter): Promise<Newsletter> {
    const [newsletter] = await db
      .insert(newsletters)
      .values(insertNewsletter)
      .returning();
    return newsletter;
  }

  async deleteNewsletter(id: number): Promise<void> {
    await db.delete(newsletters).where(eq(newsletters.id, id));
  }
}

export const storage = new DatabaseStorage();