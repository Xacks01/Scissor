import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Standard SHA-256 hashing using Web Crypto
export async function hashApiKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Generate a random secure API key string
function generateRandomKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sc_live_${hex}`;
}

// Generate a new API key for the user
export const generate = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized.");
    }
    const userId = identity.subject;

    // 1. Generate key
    const plaintextKey = generateRandomKey();
    
    // 2. Hash key
    const keyHash = await hashApiKey(plaintextKey);
    
    // 3. Save to database
    const keyId = await ctx.db.insert("apiKeys", {
      userId,
      name: args.name.trim() || "API Key",
      keyHash,
      createdAt: Date.now(),
    });

    // 4. Return plaintext key once
    return {
      _id: keyId,
      name: args.name,
      plaintextKey,
      createdAt: Date.now(),
    };
  },
});

// List all API keys for the user (hiding the hashes, just metadata)
export const list = query({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }
    const userId = identity.subject;

    const keys = await ctx.db
      .query("apiKeys")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    // Map to remove keyHash from client responses
    return keys.map((k) => ({
      _id: k._id,
      name: k.name,
      createdAt: k.createdAt,
      lastUsedAt: k.lastUsedAt,
    }));
  },
});

// Revoke an API key
export const revoke = mutation({
  args: { id: v.id("apiKeys") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("API Key not found.");
    }

    const identity = await ctx.auth.getUserIdentity();
    if (!identity || existing.userId !== identity.subject) {
      throw new Error("Unauthorized.");
    }

    await ctx.db.delete(args.id);
    return { success: true };
  },
});

// Internal query to validate an API key hash
export const validateKey = query({
  args: { hash: v.string() },
  handler: async (ctx, args) => {
    const record = await ctx.db
      .query("apiKeys")
      .withIndex("by_keyHash", (q) => q.eq("keyHash", args.hash))
      .first();
    return record || null;
  },
});

// Internal mutation to update key usage timestamp
export const updateLastUsed = mutation({
  args: { id: v.id("apiKeys") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      lastUsedAt: Date.now(),
    });
  },
});
