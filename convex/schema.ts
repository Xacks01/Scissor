import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  links: defineTable({
    userId: v.optional(v.string()), // Clerk user ID or undefined for anonymous
    originalUrl: v.string(),
    shortUrl: v.string(),
    slug: v.string(),
    clickCount: v.number(),
    status: v.string(), // "active" | "expired"
    expiresAt: v.optional(v.number()), // Unix timestamp in ms
    redirectType: v.string(), // "301" | "302"
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_userId", ["userId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_status", ["status"])
    .index("by_expiresAt", ["expiresAt"]),

  clickEvents: defineTable({
    linkId: v.id("links"),
    timestamp: v.number(),
    country: v.optional(v.string()),
    city: v.optional(v.string()),
    referrer: v.optional(v.string()),
    device: v.optional(v.string()),
    browser: v.optional(v.string()),
    operatingSystem: v.optional(v.string()),
    ipHash: v.optional(v.string()),
  })
    .index("by_linkId", ["linkId"])
    .index("by_timestamp", ["timestamp"])
    .index("by_linkId_and_timestamp", ["linkId", "timestamp"]),

  users: defineTable({
    clerkUserId: v.string(),
    email: v.string(),
    createdAt: v.number(),
    subscriptionTier: v.string(), // "free" | "pro"
  })
    .index("by_clerkUserId", ["clerkUserId"]),

  apiKeys: defineTable({
    userId: v.string(), // Clerk user ID
    name: v.string(),
    keyHash: v.string(), // SHA-256 hash of API key
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
  })
    .index("by_keyHash", ["keyHash"])
    .index("by_userId", ["userId"]),

  blockedDomains: defineTable({
    domain: v.string(),
    createdAt: v.number(),
  })
    .index("by_domain", ["domain"]),
});
