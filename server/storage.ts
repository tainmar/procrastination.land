import { users, websites, User, Website, InsertUser, InsertWebsite } from "@shared/schema";
import session from "express-session";
import { db } from "./db";
import { eq } from "drizzle-orm";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getWebsites(): Promise<Website[]>;
  getWebsite(id: number): Promise<Website | undefined>;
  createWebsite(website: InsertWebsite & { 
    title: string;
    description: string;
    category: string;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website>;
  updateWebsite(id: number, website: Partial<Website>): Promise<Website>;
  deleteWebsite(id: number): Promise<void>;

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

  async getWebsites(): Promise<Website[]> {
    return await db.select().from(websites);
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
    category: string;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website> {
    const [website] = await db
      .insert(websites)
      .values({
        ...data,
        upvotes: 0,
        downvotes: 0,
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
}

export const storage = new DatabaseStorage();