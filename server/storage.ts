import { User, Website, InsertUser, InsertWebsite } from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getWebsites(): Promise<Website[]>;
  getWebsite(id: number): Promise<Website | undefined>;
  createWebsite(website: InsertWebsite): Promise<Website>;
  updateWebsite(id: number, website: Partial<Website>): Promise<Website>;
  deleteWebsite(id: number): Promise<void>;
  
  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private websites: Map<number, Website>;
  private currentUserId: number;
  private currentWebsiteId: number;
  sessionStore: session.Store;

  constructor() {
    this.users = new Map();
    this.websites = new Map();
    this.currentUserId = 1;
    this.currentWebsiteId = 1;
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id, isAdmin: false };
    this.users.set(id, user);
    return user;
  }

  async getWebsites(): Promise<Website[]> {
    return Array.from(this.websites.values());
  }

  async getWebsite(id: number): Promise<Website | undefined> {
    return this.websites.get(id);
  }

  async createWebsite(insertWebsite: InsertWebsite): Promise<Website> {
    const id = this.currentWebsiteId++;
    const website: Website = {
      ...insertWebsite,
      id,
      upvotes: 0,
      downvotes: 0,
      clicks: 0,
      approved: false,
      createdAt: new Date(),
    };
    this.websites.set(id, website);
    return website;
  }

  async updateWebsite(id: number, update: Partial<Website>): Promise<Website> {
    const website = await this.getWebsite(id);
    if (!website) {
      throw new Error("Website not found");
    }
    const updated = { ...website, ...update };
    this.websites.set(id, updated);
    return updated;
  }

  async deleteWebsite(id: number): Promise<void> {
    this.websites.delete(id);
  }
}

export const storage = new MemStorage();
