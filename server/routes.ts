import { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertWebsiteSchema } from "@shared/schema";
import { ZodError } from "zod";
import { WebSocketServer, WebSocket } from "ws";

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

  // Setup WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type === 'vote') {
          const { websiteId, voteType } = message;
          const website = await storage.getWebsite(websiteId);

          if (website) {
            // Updated logic: If voting up, reset down vote and increment up vote
            const updatedWebsite = await storage.updateWebsite(websiteId, {
              upvotes: website.upvotes + (voteType === 'up' ? 1 : 0),
              downvotes: website.downvotes + (voteType === 'down' ? 1 : 0),
            });

            // Broadcast the updated website to all connected clients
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