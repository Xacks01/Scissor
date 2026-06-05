import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import UAParser from "ua-parser-js";

// Helper to parse User Agent string
function parseUserAgent(uaStr?: string) {
  if (!uaStr) {
    return { browser: "Unknown", operatingSystem: "Unknown", device: "desktop" };
  }
  const parser = new UAParser(uaStr);
  const result = parser.getResult();
  
  // Normalize device type
  let deviceType = result.device.type || "desktop";
  if (deviceType === "mobile") deviceType = "mobile";
  else if (deviceType === "tablet") deviceType = "tablet";
  else deviceType = "desktop";

  return {
    browser: result.browser.name || "Unknown",
    operatingSystem: result.os.name || "Unknown",
    device: deviceType,
  };
}

// Simple deterministic hash for IP masking
function hashIp(ip: string): string {
  let hash = 0;
  for (let i = 0; i < ip.length; i++) {
    const char = ip.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16);
}

// Internal mutation to record a click event
export const recordClick = mutation({
  args: {
    linkId: v.id("links"),
    referrer: v.optional(v.string()),
    ip: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    country: v.optional(v.string()),
    city: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Increment link click count
    const link = await ctx.db.get(args.linkId);
    if (!link) {
      throw new Error("Link not found.");
    }
    
    await ctx.db.patch(args.linkId, {
      clickCount: (link.clickCount || 0) + 1,
      updatedAt: now,
    });

    const parsedUa = parseUserAgent(args.userAgent);
    const ipHash = args.ip ? hashIp(args.ip) : "anonymous";

    // Clean up referrer
    let cleanReferrer = "Direct";
    if (args.referrer) {
      try {
        const url = new URL(args.referrer);
        cleanReferrer = url.hostname || "Direct";
      } catch {
        cleanReferrer = args.referrer;
      }
    }

    // Insert click event
    await ctx.db.insert("clickEvents", {
      linkId: args.linkId,
      timestamp: now,
      country: args.country || "Unknown",
      city: args.city || "Unknown",
      referrer: cleanReferrer,
      device: parsedUa.device,
      browser: parsedUa.browser,
      operatingSystem: parsedUa.operatingSystem,
      ipHash,
    });

    return { success: true };
  },
});

// Fetch aggregated analytics dashboard stats
export const getStats = query({
  args: {
    linkId: v.optional(v.id("links")), // If omitted, get stats for all user's links
    dateRange: v.optional(v.string()), // "all" | "today" | "7days" | "30days" | "custom"
    customStart: v.optional(v.number()),
    customEnd: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized.");
    }
    const userId = identity.subject;

    // 1. Identify which link(s) we are querying
    let linkIds: string[] = [];
    if (args.linkId) {
      const link = await ctx.db.get(args.linkId);
      if (link && link.userId === userId) {
        linkIds.push(link._id);
      }
    } else {
      const userLinks = await ctx.db
        .query("links")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .collect();
      linkIds = userLinks.map((l) => l._id);
    }

    if (linkIds.length === 0) {
      return {
        totalClicks: 0,
        uniqueClicks: 0,
        clicksToday: 0,
        clicksThisWeek: 0,
        clicksThisMonth: 0,
        clicksOverTime: [],
        referrers: [],
        devices: [],
        browsers: [],
        operatingSystems: [],
        countries: [],
        cities: [],
      };
    }

    // 2. Fetch all click events for target links
    // For small/medium scale, fetch all and filter/aggregate in memory (Convex reactive model)
    // Convex executes this very fast in v8 isolates.
    let clickEvents = [];
    for (const linkId of linkIds) {
      const clicks = await ctx.db
        .query("clickEvents")
        .withIndex("by_linkId", (q) => q.eq("linkId", linkId as any))
        .collect();
      clickEvents.push(...clicks);
    }

    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    // Apply date range filters if specified
    if (args.dateRange && args.dateRange !== "all") {
      let start = 0;
      let end = now;
      if (args.dateRange === "today") start = oneDayAgo;
      else if (args.dateRange === "7days") start = sevenDaysAgo;
      else if (args.dateRange === "30days") start = thirtyDaysAgo;
      else if (args.dateRange === "custom") {
        start = args.customStart || 0;
        end = args.customEnd || now;
      }
      clickEvents = clickEvents.filter((c) => c.timestamp >= start && c.timestamp <= end);
    }

    // Sort by timestamp ascending for easy plotting
    clickEvents.sort((a, b) => a.timestamp - b.timestamp);

    // 3. Calculate Core Metrics
    const totalClicks = clickEvents.length;
    const uniqueIps = new Set(clickEvents.map((c) => c.ipHash));
    const uniqueClicks = uniqueIps.size;

    const clicksToday = clickEvents.filter((c) => c.timestamp >= oneDayAgo).length;
    const clicksThisWeek = clickEvents.filter((c) => c.timestamp >= sevenDaysAgo).length;
    const clicksThisMonth = clickEvents.filter((c) => c.timestamp >= thirtyDaysAgo).length;

    // 4. Aggregations (Referrer, Device, Browser, OS, Country, City)
    const referrersMap: Record<string, number> = {};
    const devicesMap: Record<string, number> = {};
    const browsersMap: Record<string, number> = {};
    const osMap: Record<string, number> = {};
    const countriesMap: Record<string, number> = {};
    const citiesMap: Record<string, number> = {};
    const overTimeMap: Record<string, number> = {};

    for (const event of clickEvents) {
      // Dimension tallying
      const ref = event.referrer || "Direct";
      referrersMap[ref] = (referrersMap[ref] || 0) + 1;
      
      const dev = event.device || "desktop";
      devicesMap[dev] = (devicesMap[dev] || 0) + 1;
      
      const brow = event.browser || "Unknown";
      browsersMap[brow] = (browsersMap[brow] || 0) + 1;
      
      const os = event.operatingSystem || "Unknown";
      osMap[os] = (osMap[os] || 0) + 1;
      
      const country = event.country || "Unknown";
      countriesMap[country] = (countriesMap[country] || 0) + 1;
      
      const city = event.city || "Unknown";
      citiesMap[city] = (citiesMap[city] || 0) + 1;

      // Group over time by Day: YYYY-MM-DD
      const dateStr = new Date(event.timestamp).toISOString().split("T")[0];
      overTimeMap[dateStr] = (overTimeMap[dateStr] || 0) + 1;
    }

    // Convert tallies to sorted list formats for charts
    const formatMap = (map: Record<string, number>) =>
      Object.entries(map)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

    const clicksOverTime = Object.entries(overTimeMap)
      .map(([date, clicks]) => ({ date, clicks }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalClicks,
      uniqueClicks,
      clicksToday,
      clicksThisWeek,
      clicksThisMonth,
      clicksOverTime,
      referrers: formatMap(referrersMap),
      devices: formatMap(devicesMap),
      browsers: formatMap(browsersMap),
      operatingSystems: formatMap(osMap),
      countries: formatMap(countriesMap),
      cities: formatMap(citiesMap),
    };
  },
});

// Internal query to get stats (used by public API actions)
import { internalQuery } from "./_generated/server";
export const getStatsInternal = internalQuery({
  args: {
    userId: v.string(),
    linkId: v.optional(v.id("links")),
    dateRange: v.optional(v.string()),
    customStart: v.optional(v.number()),
    customEnd: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let linkIds: string[] = [];
    if (args.linkId) {
      const link = await ctx.db.get(args.linkId);
      if (link && link.userId === args.userId) {
        linkIds.push(link._id);
      }
    } else {
      const userLinks = await ctx.db
        .query("links")
        .withIndex("by_userId", (q) => q.eq("userId", args.userId))
        .collect();
      linkIds = userLinks.map((l) => l._id);
    }

    if (linkIds.length === 0) {
      return {
        totalClicks: 0,
        uniqueClicks: 0,
        clicksToday: 0,
        clicksThisWeek: 0,
        clicksThisMonth: 0,
        clicksOverTime: [],
        referrers: [],
        devices: [],
        browsers: [],
        operatingSystems: [],
        countries: [],
        cities: [],
      };
    }

    let clickEvents = [];
    for (const linkId of linkIds) {
      const clicks = await ctx.db
        .query("clickEvents")
        .withIndex("by_linkId", (q) => q.eq("linkId", linkId as any))
        .collect();
      clickEvents.push(...clicks);
    }

    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    if (args.dateRange && args.dateRange !== "all") {
      let start = 0;
      let end = now;
      if (args.dateRange === "today") start = oneDayAgo;
      else if (args.dateRange === "7days") start = sevenDaysAgo;
      else if (args.dateRange === "30days") start = thirtyDaysAgo;
      else if (args.dateRange === "custom") {
        start = args.customStart || 0;
        end = args.customEnd || now;
      }
      clickEvents = clickEvents.filter((c) => c.timestamp >= start && c.timestamp <= end);
    }

    clickEvents.sort((a, b) => a.timestamp - b.timestamp);

    const totalClicks = clickEvents.length;
    const uniqueIps = new Set(clickEvents.map((c) => c.ipHash));
    const uniqueClicks = uniqueIps.size;

    const clicksToday = clickEvents.filter((c) => c.timestamp >= oneDayAgo).length;
    const clicksThisWeek = clickEvents.filter((c) => c.timestamp >= sevenDaysAgo).length;
    const clicksThisMonth = clickEvents.filter((c) => c.timestamp >= thirtyDaysAgo).length;

    const referrersMap: Record<string, number> = {};
    const devicesMap: Record<string, number> = {};
    const browsersMap: Record<string, number> = {};
    const osMap: Record<string, number> = {};
    const countriesMap: Record<string, number> = {};
    const citiesMap: Record<string, number> = {};
    const overTimeMap: Record<string, number> = {};

    for (const event of clickEvents) {
      const ref = event.referrer || "Direct";
      referrersMap[ref] = (referrersMap[ref] || 0) + 1;
      const dev = event.device || "desktop";
      devicesMap[dev] = (devicesMap[dev] || 0) + 1;
      const brow = event.browser || "Unknown";
      browsersMap[brow] = (browsersMap[brow] || 0) + 1;
      const os = event.operatingSystem || "Unknown";
      osMap[os] = (osMap[os] || 0) + 1;
      const country = event.country || "Unknown";
      countriesMap[country] = (countriesMap[country] || 0) + 1;
      const city = event.city || "Unknown";
      citiesMap[city] = (citiesMap[city] || 0) + 1;

      const dateStr = new Date(event.timestamp).toISOString().split("T")[0];
      overTimeMap[dateStr] = (overTimeMap[dateStr] || 0) + 1;
    }

    const formatMap = (map: Record<string, number>) =>
      Object.entries(map)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

    const clicksOverTime = Object.entries(overTimeMap)
      .map(([date, clicks]) => ({ date, clicks }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalClicks,
      uniqueClicks,
      clicksToday,
      clicksThisWeek,
      clicksThisMonth,
      clicksOverTime,
      referrers: formatMap(referrersMap),
      devices: formatMap(devicesMap),
      browsers: formatMap(browsersMap),
      operatingSystems: formatMap(osMap),
      countries: formatMap(countriesMap),
      cities: formatMap(citiesMap),
    };
  },
});
