import { Express, Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertWebsiteSchema, insertCategorySchema, insertNewsletterSchema, defaultCategories } from "@shared/schema";
import { ZodError } from "zod";
import { sendSuggestionEmail } from "./email";
import { load } from "cheerio";
import axios from "axios";

function ensureAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.isAdmin) {
    res.status(403).json({ error: "Unauthorized: Admin access required" });
    return;
  }
  next();
}

async function getFaviconAndMetadata(url: string) {
  try {
    const response = await axios.get(url);
    const $ = load(response.data);

    const title = $('title').text() || $('meta[property="og:title"]').attr('content') || 'Untitled';
    const description = $('meta[name="description"]').attr('content') || 
                     $('meta[property="og:description"]').attr('content') || 
                     'No description available';
    const favicon = $('link[rel="icon"]').attr('href') || 
                 $('link[rel="shortcut icon"]').attr('href') || 
                 new URL('/favicon.ico', url).toString();

    return { title, description, favicon };
  } catch (error) {
    console.error('Error fetching metadata:', error);
    return {
      title: 'Untitled',
      description: 'No description available',
      favicon: '/favicon.ico'
    };
  }
}

export async function setupDefaultCategories() {
  const existingCategories = await storage.getCategories();
  if (existingCategories.length === 0) {
    for (const category of defaultCategories) {
      await storage.createCategory(category);
    }
  }

  // Add a test website for NEW badge if none exist
  const websites = await storage.getWebsites(1, 1);
  if (websites.total === 0) {
    const defaultCategory = await storage.getCategoryByName("Entertainment");
    if (defaultCategory) {
      await storage.createWebsite({
        url: "https://hackertyper.net",
        title: "Hacker Typer",
        description: "Look like you're hacking into the mainframe! Perfect for impressing your colleagues.",
        categoryId: defaultCategory.id,
        timeEstimate: 15,
        favicon: "https://hackertyper.net/favicon.ico",
        approved: true,
        email: null,
      });
    }
  }
}

export function registerRoutes(app: Express) {
  setupAuth(app);
  setupDefaultCategories();

  // Categories routes
  app.get("/api/categories", async (_req, res) => {
    const categories = await storage.getCategories();
    res.json(categories);
  });

  app.post("/api/categories", ensureAdmin, async (req, res) => {
    try {
      const data = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(data);
      res.status(201).json(category);
    } catch (e) {
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        throw e;
      }
    }
  });

  app.patch("/api/categories/:id", ensureAdmin, async (req, res) => {
    try {
      const category = await storage.updateCategory(
        parseInt(req.params.id),
        req.body
      );
      res.json(category);
    } catch (e) {
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        throw e;
      }
    }
  });

  app.delete("/api/categories/:id", ensureAdmin, async (req, res) => {
    try {
      await storage.deleteCategory(parseInt(req.params.id));
      res.sendStatus(204);
    } catch (error) {
      res.status(400).json({ error: "Cannot delete category that has websites" });
    }
  });

  // Website routes
  app.get("/api/websites", async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const result = await storage.getWebsites(page, perPage);
    res.json({
      ...result,
      items: result.items.filter(w => w.approved)
    });
  });

  app.get("/api/admin/websites", ensureAdmin, async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const result = await storage.getWebsites(page, perPage);
    res.json(result);
  });

  app.post("/api/websites", async (req, res) => {
    try {
      const data = insertWebsiteSchema.parse(req.body);
      const metadata = await getFaviconAndMetadata(data.url);
      const defaultCategory = await storage.getCategoryByName("Other");

      if (!defaultCategory) {
        return res.status(500).json({ error: "Default category not found" });
      }

      const website = await storage.createWebsite({
        ...data,
        ...metadata,
        categoryId: defaultCategory.id,
        timeEstimate: 15, // Default time estimate
      });

      await sendSuggestionEmail(data.url, data.email);

      res.status(201).json(website);
    } catch (e) {
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        throw e;
      }
    }
  });

  app.patch("/api/websites/:id", ensureAdmin, async (req, res) => {
    const website = await storage.updateWebsite(
      parseInt(req.params.id),
      req.body
    );
    res.json(website);
  });

  app.delete("/api/websites/:id", ensureAdmin, async (req, res) => {
    await storage.deleteWebsite(parseInt(req.params.id));
    res.sendStatus(204);
  });

  app.post("/api/websites/:id/vote", async (req, res) => {
    try {
      const { type } = req.body;
      const websiteId = parseInt(req.params.id);
      const website = await storage.getWebsite(websiteId);

      if (!website) {
        return res.status(404).json({ error: "Website not found" });
      }

      const updates: Partial<Website> = {};
      if (type === 'up') {
        updates.upvotes = website.upvotes + 1;
      } else if (type === 'down') {
        updates.downvotes = website.downvotes + 1;
      }

      const updatedWebsite = await storage.updateWebsite(websiteId, updates);
      res.json(updatedWebsite);
    } catch (error) {
      res.status(400).json({ error: "Invalid vote" });
    }
  });

  app.post("/api/websites/:id/click", async (req, res) => {
    const website = await storage.getWebsite(parseInt(req.params.id));
    if (!website) {
      return res.sendStatus(404);
    }
    await storage.updateWebsite(website.id, {
      clicks: website.clicks + 1,
    });
    res.sendStatus(200);
  });

  app.post("/api/newsletters", async (req, res) => {
    try {
      const data = insertNewsletterSchema.parse(req.body);
      const newsletter = await storage.createNewsletter(data);
      res.status(201).json(newsletter);
    } catch (e) {
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        throw e;
      }
    }
  });

  app.get("/api/newsletters", ensureAdmin, async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const result = await storage.getNewsletters(page, perPage);
    res.json(result);
  });

  app.delete("/api/newsletters/:id", ensureAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteNewsletter(id);
      res.sendStatus(204);
    } catch (error) {
      console.error('Error deleting newsletter:', error);
      res.status(500).json({ error: "Failed to delete newsletter subscription" });
    }
  });

  return createServer(app);
}