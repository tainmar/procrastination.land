import { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertWebsiteSchema, insertCategorySchema, defaultCategories } from "@shared/schema";
import { ZodError } from "zod";
import { WebSocketServer, WebSocket } from "ws";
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
}

export function registerRoutes(app: Express): Server {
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
  app.get("/api/websites", async (_req, res) => {
    const websites = await storage.getWebsites();
    res.json(websites.filter(w => w.approved));
  });

  app.get("/api/admin/websites", ensureAdmin, async (_req, res) => {
    const websites = await storage.getWebsites();
    res.json(websites);
  });

  app.post("/api/websites", async (req, res) => {
    try {
      const data = insertWebsiteSchema.parse(req.body);
      const metadata = await getFaviconAndMetadata(data.url);
      const defaultCategory = await storage.getCategoryByName("Other");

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

  const httpServer = createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type === 'vote') {
          const { websiteId, voteType } = message;
          const website = await storage.getWebsite(websiteId);

          if (website) {
            const updatedWebsite = await storage.updateWebsite(websiteId, {
              upvotes: website.upvotes + (voteType === 'up' ? 1 : 0),
              downvotes: website.downvotes + (voteType === 'down' ? 1 : 0),
            });

            const broadcastMessage = JSON.stringify({
              type: 'vote_update',
              website: updatedWebsite,
            });

            wss.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(broadcastMessage);
              }
            });
          }
        }
      } catch (error) {
        console.error('WebSocket error:', error);
      }
    });
  });

  return httpServer;
}