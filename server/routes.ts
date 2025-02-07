import { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertWebsiteSchema } from "@shared/schema";
import { ZodError } from "zod";

function ensureAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.isAdmin) {
    res.status(403).json({ error: "Unauthorized: Admin access required" });
    return;
  }
  next();
}

export function registerRoutes(app: Express): Server {
  setupAuth(app);

  // Get all approved websites
  app.get("/api/websites", async (_req, res) => {
    const websites = await storage.getWebsites();
    res.json(websites.filter(w => w.approved));
  });

  // Get all websites (admin only)
  app.get("/api/admin/websites", ensureAdmin, async (_req, res) => {
    const websites = await storage.getWebsites();
    res.json(websites);
  });

  // Submit new website suggestion
  app.post("/api/websites", async (req, res) => {
    try {
      const data = insertWebsiteSchema.parse(req.body);
      const website = await storage.createWebsite(data);
      res.status(201).json(website);
    } catch (e) {
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        throw e;
      }
    }
  });

  // Update website (admin only)
  app.patch("/api/websites/:id", ensureAdmin, async (req, res) => {
    const website = await storage.updateWebsite(
      parseInt(req.params.id),
      req.body
    );
    res.json(website);
  });

  // Delete website (admin only)
  app.delete("/api/websites/:id", ensureAdmin, async (req, res) => {
    await storage.deleteWebsite(parseInt(req.params.id));
    res.sendStatus(204);
  });

  // Track click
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
  return httpServer;
}