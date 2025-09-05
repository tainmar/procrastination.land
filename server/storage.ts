import { users, websites, categories, contacts, User, Website, InsertUser, InsertWebsite, Category, InsertCategory, Contact, InsertContact } from "@shared/schema";
import session from "express-session";
import { db } from "./db";
import { eq, desc, asc, sql, and, gt, lte, notInArray, isNull, isNotNull } from "drizzle-orm";
import connectPg from "connect-pg-simple";
import { pool } from "./db";
import { randomBytes } from "crypto";

const PostgresSessionStore = connectPg(session);

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface WebsiteFilters {
  categoryId?: number | null;
  timeFilter?: string;
  dateSort?: string;
  showUnvisitedOnly?: boolean;
  visitedWebsites?: number[];
  viewport?: "mobile" | "desktop";
  showPublished?: boolean; // true for published, false for unpublished, undefined for all
  search?: string;
  random?: boolean;
}

export interface ContactFilters {
  subscribed?: "all" | "subscribed" | "unsubscribed";
  search?: string;
}

export interface CategoryFilters {
  search?: string;
}

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAdminUsers(): Promise<User[]>;

  getWebsites(page?: number, perPage?: number, filters?: WebsiteFilters): Promise<PaginatedResult<Website>>;
  getWebsite(id: number): Promise<Website | undefined>;
  createWebsite(website: InsertWebsite & { 
    title: string;
    description: string;
    categoryId: number | null;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website>;
  updateWebsite(id: number, website: Partial<Website>): Promise<Website>;
  deleteWebsite(id: number): Promise<void>;
  getUnpublishedWebsitesCount(): Promise<number>;
  getRandomUnpublishedWebsites(count: number): Promise<Website[]>;

  getCategories(page?: number, perPage?: number, filters?: CategoryFilters): Promise<PaginatedResult<Category>>;
  getCategory(id: number): Promise<Category | undefined>;
  getCategoryByName(name: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: number, category: Partial<Category>): Promise<Category>;
  deleteCategory(id: number): Promise<void>;

  getContacts(page?: number, perPage?: number, filters?: ContactFilters): Promise<PaginatedResult<Contact>>;
  getContact(id: number): Promise<Contact | undefined>;
  getContactByToken(token: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContact(id: number, contact: Partial<Contact>): Promise<Contact>;
  deleteContact(id: number): Promise<void>;
  getSubscribedContacts(): Promise<Contact[]>;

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

  async getWebsites(page: number = 1, perPage: number = 20, filters: WebsiteFilters = {}): Promise<PaginatedResult<Website>> {
    const offset = (page - 1) * perPage;
    const { categoryId, timeFilter, dateSort, showUnvisitedOnly, visitedWebsites = [], viewport, showPublished, random } = filters;

    // Build where conditions
    const conditions = [];
    
    if (categoryId !== null && categoryId !== undefined) {
      conditions.push(eq(websites.categoryId, categoryId));
    }
    
    if (timeFilter === "quickie") {
      conditions.push(lte(websites.timeEstimate, 15));
    } else if (timeFilter === "marathon") {
      conditions.push(gt(websites.timeEstimate, 15));
    }
    
    if (showUnvisitedOnly && visitedWebsites.length > 0) {
      conditions.push(notInArray(websites.id, visitedWebsites));
    }
    
    if (viewport) {
      conditions.push(sql`${websites.viewports} @> ARRAY[${viewport}]`);
    }
    
    if (filters.search) {
      conditions.push(sql`(${websites.url} ILIKE ${`%${filters.search}%`} OR ${websites.title} ILIKE ${`%${filters.search}%`})`);
    }

    // Handle published/unpublished filter
    if (showPublished === true) {
      conditions.push(isNotNull(websites.publishedAt));
    } else if (showPublished === false) {
      conditions.push(isNull(websites.publishedAt));
    }

    // Build base query
    let baseQuery = db.select().from(websites);
    
    // Apply where conditions
    if (conditions.length > 0) {
      baseQuery = baseQuery.where(and(...conditions)) as any;
    }

    // Apply ordering and execute query for items
    let orderedQuery;
    if (random) {
      // For random selection, use SQL RANDOM() function and ignore normal sorting
      orderedQuery = baseQuery.orderBy(sql`RANDOM()`);
    } else if (dateSort === "oldest") {
      orderedQuery = baseQuery.orderBy(asc(websites.createdAt));
    } else {
      orderedQuery = baseQuery.orderBy(desc(websites.createdAt));
    }

    const items = await orderedQuery.limit(perPage).offset(offset);

    // Get total count with same filters
    let countQuery = db.select({ count: sql<number>`count(*)` }).from(websites);
    
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions)) as any;
    }
    
    const [{ count }] = await countQuery;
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
    categoryId: number | null;
    timeEstimate: number;
    favicon: string;
  }): Promise<Website> {
    const [website] = await db
      .insert(websites)
      .values({
        ...data,
        clicks: 0,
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

  async getCategories(page: number = 1, perPage: number = 20, filters: CategoryFilters = {}): Promise<PaginatedResult<Category>> {
    const offset = (page - 1) * perPage;
    const { search } = filters;

    // Build where conditions
    const conditions = [];
    
    if (search) {
      conditions.push(sql`${categories.name} ILIKE ${`%${search}%`}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(categories)
      .where(whereClause);

    // Get paginated data
    const query = db.select().from(categories);
    
    const baseQuery = whereClause ? query.where(whereClause) : query;
    
    const items = await baseQuery
      .limit(perPage)
      .offset(offset);

    return {
      items,
      total: count,
      page,
      perPage,
      totalPages: Math.ceil(count / perPage),
    };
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

  async getContacts(page: number = 1, perPage: number = 20, filters: ContactFilters = {}): Promise<PaginatedResult<Contact>> {
    const offset = (page - 1) * perPage;
    const { subscribed, search } = filters;
    
    // Build where conditions
    const conditions = [];
    
    if (subscribed === "subscribed") {
      conditions.push(isNull(contacts.unsubscribedAt));
    } else if (subscribed === "unsubscribed") {
      conditions.push(isNotNull(contacts.unsubscribedAt));
    }
    
    if (search) {
      conditions.push(sql`${contacts.email} ILIKE ${`%${search}%`}`);
    }
    
    // Build base query
    let baseQuery = db.select().from(contacts);
    let countQuery = db.select({ count: sql<number>`count(*)` }).from(contacts);
    
    // Apply where conditions
    if (conditions.length > 0) {
      baseQuery = baseQuery.where(and(...conditions)) as any;
      countQuery = countQuery.where(and(...conditions)) as any;
    }
    
    const items = await baseQuery
      .orderBy(desc(contacts.createdAt))
      .limit(perPage)
      .offset(offset);
    
    const [{ count }] = await countQuery;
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

  async getContact(id: number): Promise<Contact | undefined> {
    const [contact] = await db
      .select()
      .from(contacts)
      .where(eq(contacts.id, id));
    return contact;
  }

  async getContactByToken(token: string): Promise<Contact | undefined> {
    const [contact] = await db
      .select()
      .from(contacts)
      .where(eq(contacts.unsubscribeToken, token));
    return contact;
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const unsubscribeToken = randomBytes(32).toString('hex');
    const [contact] = await db
      .insert(contacts)
      .values({
        ...insertContact,
        unsubscribeToken,
      })
      .returning();
    return contact;
  }

  async updateContact(id: number, update: Partial<Contact>): Promise<Contact> {
    const [contact] = await db
      .update(contacts)
      .set(update)
      .where(eq(contacts.id, id))
      .returning();
    if (!contact) {
      throw new Error("Contact not found");
    }
    return contact;
  }

  async deleteContact(id: number): Promise<void> {
    await db.delete(contacts).where(eq(contacts.id, id));
  }

  async getAdminUsers(): Promise<User[]> {
    return await db.select().from(users).where(eq(users.isAdmin, true));
  }

  async getUnpublishedWebsitesCount(): Promise<number> {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(websites)
      .where(isNull(websites.publishedAt));
    return Number(count);
  }

  async getRandomUnpublishedWebsites(count: number): Promise<Website[]> {
    return await db
      .select()
      .from(websites)
      .where(isNull(websites.publishedAt))
      .orderBy(sql`RANDOM()`)
      .limit(count);
  }

  async getSubscribedContacts(): Promise<Contact[]> {
    return await db
      .select()
      .from(contacts)
      .where(isNull(contacts.unsubscribedAt));
  }
}

export const storage = new DatabaseStorage();