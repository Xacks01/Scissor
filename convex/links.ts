import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";

// Reserved slugs that cannot be registered
export const RESERVED_SLUGS = new Set([
  "api",
  "admin",
  "dashboard",
  "login",
  "signup",
  "register",
  "pricing",
  "settings",
  "account",
  "support",
  "help",
  "status",
  "r",
  "s",
  "assets",
  "pricing",
  "docs",
]);

const CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

// Custom slug generator (nanoid alternative that is robust and runs inside v8 isolates)
export function generateSlug(length: number = 6): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += CHARSET.charAt(Math.floor(Math.random() * CHARSET.length));
  }
  return result;
}

// Strictly validates the original URL
export function validateUrl(urlStr: string): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, reason: "Only http:// and https:// protocols are allowed." };
    }
    const host = parsed.hostname.toLowerCase();
    
    // Reject localhost
    if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") {
      return { valid: false, reason: "Localhost URLs are not allowed." };
    }
    
    // Reject local network IPs (IPv4 private ranges)
    const ipPattern = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    if (ipPattern.test(host)) {
      const parts = host.split(".").map(Number);
      if (
        parts[0] === 10 ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168) ||
        parts[0] === 127 ||
        (parts[0] === 169 && parts[1] === 254)
      ) {
        return { valid: false, reason: "Local network IP URLs are not allowed." };
      }
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: "Malformed URL format." };
  }
}

// Checks if slug matches criteria
export function validateCustomSlug(slug: string): { valid: boolean; reason?: string } {
  if (slug.length < 3 || slug.length > 50) {
    return { valid: false, reason: "Custom slug must be between 3 and 50 characters." };
  }
  const slugRegex = /^[a-zA-Z0-9-]+$/;
  if (!slugRegex.test(slug)) {
    return { valid: false, reason: "Custom slug can only contain letters, numbers, and hyphens." };
  }
  if (RESERVED_SLUGS.has(slug.toLowerCase())) {
    return { valid: false, reason: "This slug is reserved for system use." };
  }
  return { valid: true };
}

// Checks if the destination domain is in the blocklist
async function isBlockedDomain(db: any, urlStr: string): Promise<boolean> {
  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.toLowerCase();
    
    const hardcodedBlocks = [
      "test-phishing.com",
      "phish-site.net",
      "malware-download.ru",
      "scam-url.biz",
      "bad-domain.co",
    ];
    if (hardcodedBlocks.some(d => hostname === d || hostname.endsWith("." + d))) {
      return true;
    }

    const blocked = await db
      .query("blockedDomains")
      .withIndex("by_domain", (q: any) => q.eq("domain", hostname))
      .first();
    if (blocked) return true;

    // Check parent domain
    const parts = hostname.split(".");
    if (parts.length > 2) {
      const parentDomain = parts.slice(-2).join(".");
      const parentBlocked = await db
        .query("blockedDomains")
        .withIndex("by_domain", (q: any) => q.eq("domain", parentDomain))
        .first();
      if (parentBlocked) return true;
    }
    
    return false;
  } catch {
    return true; // block invalid URLs
  }
}

// Live availability check for custom slugs
export const checkSlugAvailability = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const cleaned = args.slug.trim();
    const validation = validateCustomSlug(cleaned);
    if (!validation.valid) {
      return { available: false, reason: validation.reason };
    }
    
    const existing = await ctx.db
      .query("links")
      .withIndex("by_slug", (q) => q.eq("slug", cleaned))
      .first();
      
    if (existing) {
      return { available: false, reason: "This slug is already taken." };
    }
    
    return { available: true };
  },
});

// Create a new shortened link
export const create = mutation({
  args: {
    originalUrl: v.string(),
    customSlug: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    redirectType: v.string(), // "301" | "302"
    clientIp: v.optional(v.string()), // passed for anonymous users
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // 1. Validate destination URL
    const urlValidation = validateUrl(args.originalUrl);
    if (!urlValidation.valid) {
      throw new Error(urlValidation.reason || "Invalid URL.");
    }
    
    // 2. Anti-abuse blocklist check
    const blocked = await isBlockedDomain(ctx.db, args.originalUrl);
    if (blocked) {
      throw new Error("This destination URL belongs to a domain flagged for phishing, malware, or abuse.");
    }

    // 3. Resolve user identity and rate limits
    let userIdentifier: string | undefined = undefined;
    const identity = await ctx.auth.getUserIdentity();
    if (identity) {
      userIdentifier = identity.subject; // Clerk userId
    } else {
      // Rate limit anonymous users by IP: max 5 links per 24 hours
      if (!args.clientIp) {
        throw new Error("Anonymous request missing IP address for rate limiting.");
      }
      userIdentifier = `anon:${args.clientIp}`;
      
      const oneDayAgo = now - 24 * 60 * 60 * 1000;
      const recentAnonLinks = await ctx.db
        .query("links")
        .withIndex("by_userId", (q) => q.eq("userId", userIdentifier))
        .filter((q) => q.gte(q.field("createdAt"), oneDayAgo))
        .collect();
        
      if (recentAnonLinks.length >= 5) {
        throw new Error("Rate limit exceeded: Anonymous users can create up to 5 links per day. Please sign up to enjoy unlimited links!");
      }
    }

    // 4. Resolve slug
    let slug = "";
    if (args.customSlug) {
      const custom = args.customSlug.trim();
      const customValidation = validateCustomSlug(custom);
      if (!customValidation.valid) {
        throw new Error(customValidation.reason);
      }
      
      const existing = await ctx.db
        .query("links")
        .withIndex("by_slug", (q) => q.eq("slug", custom))
        .first();
      if (existing) {
        throw new Error("Slug is already in use.");
      }
      slug = custom;
    } else {
      // Generate a unique 6-character slug (with collision handling)
      let isUnique = false;
      let retries = 0;
      while (!isUnique && retries < 5) {
        slug = generateSlug(6);
        if (RESERVED_SLUGS.has(slug.toLowerCase())) {
          retries++;
          continue;
        }
        const existing = await ctx.db
          .query("links")
          .withIndex("by_slug", (q) => q.eq("slug", slug))
          .first();
        if (!existing) {
          isUnique = true;
        } else {
          retries++;
        }
      }
      if (!isUnique) {
        throw new Error("Failed to generate a unique short slug. Please try again.");
      }
    }

    // 5. Check if initial state is already expired
    const status = args.expiresAt && args.expiresAt < now ? "expired" : "active";

    // 6. Insert link document
    const linkId = await ctx.db.insert("links", {
      userId: userIdentifier,
      originalUrl: args.originalUrl,
      shortUrl: "", // We will update this or construct it dynamically in the response
      slug,
      clickCount: 0,
      status,
      expiresAt: args.expiresAt,
      redirectType: args.redirectType || "302",
      createdAt: now,
      updatedAt: now,
    });

    const shortUrl = `/r/${slug}`; // relative short URL, client prepends domain
    await ctx.db.patch(linkId, { shortUrl });

    return {
      _id: linkId,
      slug,
      shortUrl,
      originalUrl: args.originalUrl,
      createdAt: now,
    };
  },
});

// Update an existing link details
export const update = mutation({
  args: {
    id: v.id("links"),
    originalUrl: v.string(),
    expiresAt: v.optional(v.number()),
    redirectType: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("Link not found.");
    }

    // Verify ownership
    const identity = await ctx.auth.getUserIdentity();
    if (!identity || existing.userId !== identity.subject) {
      throw new Error("Unauthorized.");
    }

    // Validate URL
    const urlValidation = validateUrl(args.originalUrl);
    if (!urlValidation.valid) {
      throw new Error(urlValidation.reason);
    }

    const blocked = await isBlockedDomain(ctx.db, args.originalUrl);
    if (blocked) {
      throw new Error("This destination URL belongs to a domain flagged for abuse.");
    }

    const status = args.expiresAt && args.expiresAt < now ? "expired" : "active";

    await ctx.db.patch(args.id, {
      originalUrl: args.originalUrl,
      expiresAt: args.expiresAt,
      redirectType: args.redirectType,
      status,
      updatedAt: now,
    });

    return { _id: args.id, status };
  },
});

// Delete a link and its click event logs
export const deleteLink = mutation({
  args: { id: v.id("links") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("Link not found.");
    }

    // Verify ownership
    const identity = await ctx.auth.getUserIdentity();
    if (!identity || existing.userId !== identity.subject) {
      throw new Error("Unauthorized.");
    }

    // Delete all associated click events
    const clicks = await ctx.db
      .query("clickEvents")
      .withIndex("by_linkId", (q) => q.eq("linkId", args.id))
      .collect();
    for (const click of clicks) {
      await ctx.db.delete(click._id);
    }

    // Delete link
    await ctx.db.delete(args.id);
    return { success: true };
  },
});

// Bulk Delete Links
export const bulkDelete = mutation({
  args: { ids: v.array(v.id("links")) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized.");
    }
    const userId = identity.subject;

    for (const id of args.ids) {
      const link = await ctx.db.get(id);
      if (link && link.userId === userId) {
        // Delete click events
        const clicks = await ctx.db
          .query("clickEvents")
          .withIndex("by_linkId", (q) => q.eq("linkId", id))
          .collect();
        for (const click of clicks) {
          await ctx.db.delete(click._id);
        }
        await ctx.db.delete(id);
      }
    }
    return { success: true };
  },
});

// List links with search, filters, sorting, and pagination
export const list = query({
  args: {
    search: v.optional(v.string()),
    status: v.optional(v.string()), // "all" | "active" | "expired"
    sortBy: v.optional(v.string()), // "newest" | "oldest" | "clicks"
    dateRange: v.optional(v.string()), // "all" | "today" | "7days" | "30days" | "custom"
    customStart: v.optional(v.number()),
    customEnd: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return []; // Return empty if not logged in
    }
    const userId = identity.subject;

    let queryBuilder = ctx.db
      .query("links")
      .withIndex("by_userId", (q) => q.eq("userId", userId));

    let links = await queryBuilder.collect();

    // 1. Filter by status
    if (args.status && args.status !== "all") {
      links = links.filter((l) => l.status === args.status);
    }

    // 2. Filter by Search (slug or original URL)
    if (args.search) {
      const searchLower = args.search.toLowerCase();
      links = links.filter(
        (l) =>
          l.slug.toLowerCase().includes(searchLower) ||
          l.originalUrl.toLowerCase().includes(searchLower)
      );
    }

    // 3. Filter by Date Range
    if (args.dateRange && args.dateRange !== "all") {
      const now = Date.now();
      let startRange = 0;
      if (args.dateRange === "today") {
        startRange = now - 24 * 60 * 60 * 1000;
      } else if (args.dateRange === "7days") {
        startRange = now - 7 * 24 * 60 * 60 * 1000;
      } else if (args.dateRange === "30days") {
        startRange = now - 30 * 24 * 60 * 60 * 1000;
      } else if (args.dateRange === "custom" && args.customStart) {
        startRange = args.customStart;
      }

      let endRange = now;
      if (args.dateRange === "custom" && args.customEnd) {
        endRange = args.customEnd;
      }

      links = links.filter((l) => l.createdAt >= startRange && l.createdAt <= endRange);
    }

    // 4. Sort results
    const sortBy = args.sortBy || "newest";
    if (sortBy === "newest") {
      links.sort((a, b) => b.createdAt - a.createdAt);
    } else if (sortBy === "oldest") {
      links.sort((a, b) => a.createdAt - b.createdAt);
    } else if (sortBy === "clicks") {
      links.sort((a, b) => b.clickCount - a.clickCount);
    }

    return links;
  },
});

// Single link lookup for details
export const get = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    return link;
  },
});

// Cron-triggered internal mutation to transition expired links
export const expireLinksInternal = internalMutation({
  handler: async (ctx) => {
    const now = Date.now();
    const activeExpiredLinks = await ctx.db
      .query("links")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    let count = 0;
    for (const link of activeExpiredLinks) {
      if (link.expiresAt && link.expiresAt < now) {
        await ctx.db.patch(link._id, {
          status: "expired",
          updatedAt: now,
        });
        count++;
      }
    }
    console.log(`Cron: Expired ${count} links.`);
  },
});

// Internal mutation to create a link (used by public API actions with API key authentication)
export const createInternal = internalMutation({
  args: {
    userId: v.string(),
    originalUrl: v.string(),
    customSlug: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    redirectType: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // 1. Validate destination URL
    const urlValidation = validateUrl(args.originalUrl);
    if (!urlValidation.valid) {
      throw new Error(urlValidation.reason || "Invalid URL.");
    }
    
    // 2. Anti-abuse check
    const blocked = await isBlockedDomain(ctx.db, args.originalUrl);
    if (blocked) {
      throw new Error("This destination URL belongs to a domain flagged for abuse.");
    }

    // 3. Resolve slug
    let slug = "";
    if (args.customSlug) {
      const custom = args.customSlug.trim();
      const customValidation = validateCustomSlug(custom);
      if (!customValidation.valid) {
        throw new Error(customValidation.reason);
      }
      
      const existing = await ctx.db
        .query("links")
        .withIndex("by_slug", (q) => q.eq("slug", custom))
        .first();
      if (existing) {
        throw new Error("Slug is already in use.");
      }
      slug = custom;
    } else {
      let isUnique = false;
      let retries = 0;
      while (!isUnique && retries < 5) {
        slug = generateSlug(6);
        if (RESERVED_SLUGS.has(slug.toLowerCase())) {
          retries++;
          continue;
        }
        const existing = await ctx.db
          .query("links")
          .withIndex("by_slug", (q) => q.eq("slug", slug))
          .first();
        if (!existing) {
          isUnique = true;
        } else {
          retries++;
        }
      }
      if (!isUnique) {
        throw new Error("Failed to generate a unique short slug.");
      }
    }

    const status = args.expiresAt && args.expiresAt < now ? "expired" : "active";

    const linkId = await ctx.db.insert("links", {
      userId: args.userId,
      originalUrl: args.originalUrl,
      shortUrl: "",
      slug,
      clickCount: 0,
      status,
      expiresAt: args.expiresAt,
      redirectType: args.redirectType || "302",
      createdAt: now,
      updatedAt: now,
    });

    const shortUrl = `/r/${slug}`;
    await ctx.db.patch(linkId, { shortUrl });

    return {
      _id: linkId,
      slug,
      shortUrl,
      originalUrl: args.originalUrl,
      createdAt: now,
    };
  },
});

// Internal mutation to delete a link (used by public API actions)
export const deleteInternal = internalMutation({
  args: {
    slug: v.string(),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("links")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
      
    if (!existing) {
      throw new Error("Link not found.");
    }

    if (existing.userId !== args.userId) {
      throw new Error("Unauthorized.");
    }

    // Delete associated click events
    const clicks = await ctx.db
      .query("clickEvents")
      .withIndex("by_linkId", (q) => q.eq("linkId", existing._id))
      .collect();
    for (const click of clicks) {
      await ctx.db.delete(click._id);
    }

    await ctx.db.delete(existing._id);
    return { success: true };
  },
});

