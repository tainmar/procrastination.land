import { Express, Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { setupAuth } from "./auth";
import { storage, ContactFilters, CategoryFilters } from "./storage";
import { insertWebsiteSchema, insertCategorySchema, insertContactSchema, defaultCategories } from "@shared/schema";
import { ZodError } from "zod";
import { load } from "cheerio";
import axios from "axios";
import { testFridayNewsletter } from "./test-jobs";
import { sendNewsletterEmail } from "./email";

// Common error handler for CRUD operations
function handleCrudError(e: unknown, res: Response) {
  if (e instanceof ZodError) {
    res.status(400).json(e.errors);
  } else {
    console.error('CRUD operation error:', e);
    res.status(500).json({ 
      error: "Operation failed",
      message: e instanceof Error ? e.message : "Unknown error"
    });
  }
}


function ensureAdmin(req: Request, res: Response, next: NextFunction) {
  // First check if user is authenticated
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized: Login required" });
    return;
  }
  
  // Then check if user has admin privileges
  if (!req.user.isAdmin) {
    res.status(403).json({ error: "Unauthorized: Admin access required" });
    return;
  }
  
  next();
}

async function getFavicon(url: string) {
  try {
    const response = await axios.get(url, {
      timeout: 5000,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ProcrastiNation/1.0;)'
      }
    });
    const $ = load(response.data);

    // Get favicon with better fallbacks
    let favicon = $('link[rel="icon"]').attr('href') || 
                 $('link[rel="shortcut icon"]').attr('href') ||
                 $('link[rel="apple-touch-icon"]').attr('href');

    // Make favicon URL absolute if it's relative
    if (favicon && !favicon.startsWith('http')) {
      try {
        favicon = new URL(favicon, url).toString();
      } catch {
        favicon = new URL('/favicon.ico', url).toString();
      }
    } else if (!favicon) {
      favicon = new URL('/favicon.ico', url).toString();
    }

    // Validate favicon URL
    try {
      await axios.head(favicon, { timeout: 2000 });
      return favicon;
    } catch {
      return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";
    }
  } catch (error) {
    console.error('Error fetching favicon:', error);
    return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='10'%3E%3C/circle%3E%3Cline x1='2' y1='12' x2='22' y2='12'%3E%3C/line%3E%3Cpath d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'%3E%3C/path%3E%3C/svg%3E";
    }
}

async function getWebsiteMetadata(url: string) {
  try {
    const response = await axios.get(url, {
      timeout: 7000, // 7 second timeout as requested
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ProcrastiNation/1.0;)'
      }
    });
    const $ = load(response.data);

    // Get title - prioritize og:title, then title tag
    const title = $('meta[property="og:title"]').attr('content') || 
                  $('meta[name="twitter:title"]').attr('content') || 
                  $('title').text().trim() || 
                  '';

    // Get description - prioritize og:description, then meta description
    const description = $('meta[property="og:description"]').attr('content') || 
                       $('meta[name="twitter:description"]').attr('content') || 
                       $('meta[name="description"]').attr('content') || 
                       '';

    return {
      title: title.substring(0, 200), // Limit title length
      description: description.substring(0, 500) // Limit description length
    };
  } catch (error) {
    console.error('Error fetching website metadata:', error);
    throw new Error('Failed to fetch website metadata');
  }
}

export async function setupDefaultCategories() {
  const existingCategories = await storage.getCategories();
  if (existingCategories.items.length === 0) {
    for (const category of defaultCategories) {
      await storage.createCategory(category);
    }
  }
}

export function registerRoutes(app: Express) {
  setupAuth(app);
  setupDefaultCategories();

  // Categories routes
  app.get("/api/categories", async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 50;
    const search = req.query.search as string;
    
    const filters: any = {};
    if (search) filters.search = search;
    
    const result = await storage.getCategories(page, perPage, filters);
    res.json(result);
  });


  app.post("/api/categories", ensureAdmin, async (req, res) => {
    try {
      const data = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(data);
      res.status(201).json(category);
    } catch (e) {
      handleCrudError(e, res);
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
      handleCrudError(e, res);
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

  // Contacts routes
  app.get("/api/contacts", ensureAdmin, async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const subscribed = req.query.subscribed as string;
    const search = req.query.search as string;
    
    const filters: any = {};
    if (subscribed) filters.subscribed = subscribed;
    if (search) filters.search = search;
    
    const result = await storage.getContacts(page, perPage, filters);
    res.json(result);
  });

  app.post("/api/contacts", async (req, res) => {
    try {
      const data = insertContactSchema.parse(req.body);
      
      // Check if email already exists - get all contacts to check email uniqueness
      const existingContacts = await storage.getContacts(1, 1000); // Get a large number to check all
      const emailExists = existingContacts.items.some(contact => contact.email === data.email && !contact.unsubscribedAt);
      
      if (emailExists) {
        return res.status(400).json({ error: "Email already subscribed" });
      }
      
      const contact = await storage.createContact(data);
      res.status(201).json(contact);
    } catch (e) {
      handleCrudError(e, res);
    }
  });

  app.delete("/api/contacts/:id", ensureAdmin, async (req, res) => {
    await storage.deleteContact(parseInt(req.params.id));
    res.sendStatus(204);
  });

  // Unsubscribe routes
  app.get("/api/unsubscribe/:token", async (req, res) => {
    try {
      const contact = await storage.getContactByToken(req.params.token);
      if (!contact) {
        return res.status(404).json({ error: "Invalid unsubscribe link" });
      }
      res.json({ email: contact.email, isSubscribed: !contact.unsubscribedAt });
    } catch (error) {
      res.status(500).json({ error: "Server error" });
    }
  });

  app.post("/api/unsubscribe/:token", async (req, res) => {
    try {
      const contact = await storage.getContactByToken(req.params.token);
      if (!contact) {
        return res.status(404).json({ error: "Invalid unsubscribe link" });
      }

      const updatedContact = await storage.updateContact(contact.id, {
        unsubscribedAt: new Date()
      });
      res.json({ message: "Successfully unsubscribed", contact: updatedContact });
    } catch (error) {
      res.status(500).json({ error: "Server error" });
    }
  });

  app.post("/api/resubscribe/:token", async (req, res) => {
    try {
      const contact = await storage.getContactByToken(req.params.token);
      if (!contact) {
        return res.status(404).json({ error: "Invalid unsubscribe link" });
      }

      const updatedContact = await storage.updateContact(contact.id, {
        unsubscribedAt: null
      });
      res.json({ message: "Successfully re-subscribed", contact: updatedContact });
    } catch (error) {
      res.status(500).json({ error: "Server error" });
    }
  });

  // Website routes
  app.get("/api/websites", async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const categoryId = req.query.category_id ? parseInt(req.query.category_id as string) : null;
    const timeFilter = req.query.time_filter as string;
    const dateSort = req.query.date_sort as string;
    const showUnvisitedOnly = req.query.show_unvisited_only === 'true';
    const viewport = req.query.viewport as "mobile" | "desktop" | undefined;
    const search = req.query.search as string | undefined;
    const random = req.query.random === 'true';
    
    // Parse visited websites from query if provided (for unvisited filter)
    const visitedWebsites = req.query.visited_websites ? 
      JSON.parse(req.query.visited_websites as string) : [];
    
    const result = await storage.getWebsites(
      page, 
      perPage, 
      {
        categoryId,
        timeFilter,
        dateSort,
        showUnvisitedOnly,
        visitedWebsites,
        viewport,
        showPublished: true, // Only show published websites on the public endpoint
        search,
        random
      }
    );
    res.json(result);
  });

  app.get("/api/admin/websites", ensureAdmin, async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.per_page as string) || 20;
    const showPublished = req.query.show_published === 'true' ? true : req.query.show_published === 'false' ? false : false; // Default to unpublished
    const search = req.query.search as string | undefined;
    const result = await storage.getWebsites(page, perPage, { showPublished, search });
    res.json(result);
  });

  app.post("/api/websites", ensureAdmin, async (req, res) => {
    try {
      const data = insertWebsiteSchema.parse(req.body);

      // Only fetch favicon, use user-provided title and description
      const favicon = await getFavicon(data.url);

      // Use the provided categoryId or get the default "Other" category
      let categoryId = data.categoryId;
      if (!categoryId) {
        const defaultCategory = await storage.getCategoryByName("Other");
        if (!defaultCategory) {
          // Create the Other category if it doesn't exist
          const otherCategory = await storage.createCategory({
            name: "Other",
            color: "#D4A5FF"
          });
          categoryId = otherCategory.id;
        } else {
          categoryId = defaultCategory.id;
        }
      }

      const website = await storage.createWebsite({
        ...data,
        favicon,
        categoryId,
        timeEstimate: data.timeEstimate || 15
      });


      res.status(201).json(website);
    } catch (e) {
      console.error('Error creating website:', e);
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        res.status(500).json({ 
          error: "Failed to create website",
          message: e instanceof Error ? e.message : "Unknown error"
        });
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

  // New endpoint for fetching website metadata
  app.post("/api/websites/metadata", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ error: "URL is required" });
      }

      const metadata = await getWebsiteMetadata(url);
      res.json(metadata);
    } catch (error) {
      console.error('Error fetching website metadata:', error);
      res.status(500).json({ 
        error: "Failed to fetch website metadata",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Admin route to create unpublished websites
  app.post("/api/admin/websites", ensureAdmin, async (req, res) => {
    try {
      const data = insertWebsiteSchema.parse(req.body);

      // Only fetch favicon, use user-provided title and description
      const favicon = await getFavicon(data.url);

      // Use the provided categoryId or get the default "Other" category
      let categoryId = data.categoryId;
      if (!categoryId) {
        const defaultCategory = await storage.getCategoryByName("Other");
        if (!defaultCategory) {
          // Create the Other category if it doesn't exist
          const otherCategory = await storage.createCategory({
            name: "Other",
            color: "#D4A5FF"
          });
          categoryId = otherCategory.id;
        } else {
          categoryId = defaultCategory.id;
        }
      }

      const website = await storage.createWebsite({
        ...data,
        favicon,
        categoryId,
        timeEstimate: data.timeEstimate || 15
        // Note: publishedAt is not set, so this website will be unpublished
      });

      res.status(201).json(website);
    } catch (e) {
      console.error('Error creating website:', e);
      if (e instanceof ZodError) {
        res.status(400).json(e.errors);
      } else {
        res.status(500).json({ 
          error: "Failed to create website",
          message: e instanceof Error ? e.message : "Unknown error"
        });
      }
    }
  });

  // Admin route to publish/unpublish websites
  app.patch("/api/admin/websites/:id/publish", ensureAdmin, async (req, res) => {
    try {
      const website = await storage.getWebsite(parseInt(req.params.id));
      if (!website) {
        return res.sendStatus(404);
      }

      const { publish } = req.body;
      const publishedAt = publish ? new Date() : null;

      const updatedWebsite = await storage.updateWebsite(website.id, {
        publishedAt
      });

      res.json(updatedWebsite);
    } catch (error) {
      console.error('Error updating website publish status:', error);
      res.status(500).json({ 
        error: "Failed to update website publish status",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Admin test endpoint for Friday newsletter dry run
  app.get("/api/admin/test/friday-newsletter", ensureAdmin, async (req, res) => {
    try {
      await testFridayNewsletter();
      res.json({ ok: true, message: "Newsletter test completed - check server logs for details" });
    } catch (error) {
      console.error('Newsletter test error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  // Admin test endpoint for controlled newsletter send
  app.post("/api/admin/test/send-newsletter", ensureAdmin, async (req, res) => {
    try {
      const limit = Number(req.query.limit ?? 1);
      const overrideTo = (req.query.overrideTo as string) || "";
      
      const websites = (await storage.getRandomUnpublishedWebsites(2)).slice(0, 2);
      const contacts = (await storage.getSubscribedContacts()).slice(0, limit);
      
      if (websites.length < 2) {
        return res.status(400).json({ error: "Not enough unpublished websites (need at least 2)" });
      }
      
      if (contacts.length === 0) {
        return res.status(400).json({ error: "No subscribed contacts found" });
      }
      
      const emailData = contacts.map(contact => ({
        email: overrideTo || contact.email,
        unsubscribeToken: contact.unsubscribeToken
      }));
      
      const websiteData = websites.map(website => ({
        url: website.url,
        title: website.title,
        description: website.description,
        timeEstimate: website.timeEstimate
      }));
      
      console.log(`Test sending newsletter to ${emailData.length} recipients...`);
      const results = await sendNewsletterEmail(emailData, websiteData);
      
      if (results === false) {
        return res.status(500).json({ error: "Email sending failed - RESEND_API_KEY not configured" });
      }
      
      res.json({ 
        results,
        summary: {
          total: results.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length
        }
      });
    } catch (error) {
      console.error('Test newsletter send error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  return createServer(app);
}