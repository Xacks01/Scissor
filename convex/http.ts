import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { hashApiKey } from "./apiKeys";

const http = httpRouter();

// 1. GET /r/:slug - Redirect Flow
http.route({
  pathPrefix: "/r/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const slug = url.pathname.substring("/r/".length);
    
    if (!slug) {
      return new Response(JSON.stringify({ error: "Missing redirect slug." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const link = await ctx.runQuery(api.links.get, { slug });
    if (!link) {
      return new Response("Short Link Not Found", { status: 404 });
    }

    const now = Date.now();
    if (link.status === "expired" || (link.expiresAt && link.expiresAt < now)) {
      // Branded Expiration HTML page returning HTTP 410 Gone
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Link Expired | Scissor</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    body {
      background: radial-gradient(circle at center, #0f172a 0%, #020617 100%);
      color: #f8fafc;
      font-family: 'Outfit', sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 24px;
      box-sizing: border-box;
    }
    .card {
      background: rgba(15, 23, 42, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 24px;
      padding: 48px 32px;
      text-align: center;
      max-width: 480px;
      width: 100%;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(16px);
      animation: fadeIn 0.6s ease-out;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .logo {
      font-weight: 800;
      font-size: 2.25rem;
      letter-spacing: -0.05em;
      background: linear-gradient(135deg, #818cf8 0%, #c084fc 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin-bottom: 24px;
    }
    .icon {
      width: 64px;
      height: 64px;
      background: rgba(239, 68, 68, 0.1);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px auto;
      color: #ef4444;
      border: 1px solid rgba(239, 68, 68, 0.2);
    }
    h1 {
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0 0 12px 0;
      color: #f1f5f9;
    }
    p {
      color: #94a3b8;
      font-size: 1rem;
      line-height: 1.6;
      margin: 0 0 32px 0;
    }
    .btn {
      background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
      color: #ffffff;
      text-decoration: none;
      padding: 12px 28px;
      border-radius: 12px;
      font-weight: 600;
      font-size: 0.95rem;
      display: inline-block;
      transition: all 0.2s ease;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
    }
    .btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(79, 70, 229, 0.4);
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">Scissor</div>
    <div class="icon">
      <svg fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" style="width: 32px; height: 32px;">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    </div>
    <h1>Short Link Expired</h1>
    <p>This link had a configured expiration limit and has expired or been terminated by its owner. It is no longer accessible.</p>
    <a href="/" class="btn">Create Your Own Link</a>
  </div>
</body>
</html>`;

      return new Response(html, {
        status: 410,
        headers: { "Content-Type": "text/html" },
      });
    }

    // Capture geolocation, referrer, browser, device, OS, and client IP headers
    const referrer = request.headers.get("referer") || undefined;
    const ip = request.headers.get("x-forwarded-for") || undefined;
    const userAgent = request.headers.get("user-agent") || undefined;
    const country = request.headers.get("x-vercel-ip-country") || undefined;
    const city = request.headers.get("x-vercel-ip-city") || undefined;

    // Async log click event to Convex (won't block execution)
    await ctx.runMutation(api.analytics.recordClick, {
      linkId: link._id,
      referrer,
      ip,
      userAgent,
      country,
      city,
    });

    const statusType = link.redirectType === "301" ? 301 : 302;
    return new Response(null, {
      status: statusType,
      headers: {
        Location: link.originalUrl,
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  }),
});

// Helper for API Authentication using headers
async function getUserIdFromApiKey(ctx: any, request: Request): Promise<string | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  const hash = await hashApiKey(token);
  
  const keyRecord = await ctx.runQuery(api.apiKeys.validateKey, { hash });
  if (!keyRecord) {
    return null;
  }
  
  await ctx.runMutation(api.apiKeys.updateLastUsed, { id: keyRecord._id });
  return keyRecord.userId;
}

// CORS Helper Response
function corsResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

// OPTIONS pre-flight handler
const optionsHandler = httpAction(async () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
});

http.route({ pathPrefix: "/api/", method: "OPTIONS", handler: optionsHandler });

// 2. POST /api/shorten - Public link creation
http.route({
  path: "/api/shorten",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const userId = await getUserIdFromApiKey(ctx, request);
    if (!userId) {
      return corsResponse({ error: "Unauthorized. Valid Bearer API key required." }, 401);
    }

    try {
      const body = await request.json();
      const { originalUrl, customSlug, expiresAt, redirectType } = body;
      
      if (!originalUrl) {
        return corsResponse({ error: "Missing originalUrl in request body." }, 400);
      }

      // Create short link securely using internal mutation
      const link = await ctx.runMutation(internal.links.createInternal, {
        userId,
        originalUrl,
        customSlug,
        expiresAt,
        redirectType: redirectType || "302",
      });

      return corsResponse(link);
    } catch (e: any) {
      return corsResponse({ error: e.message || "Invalid shorten request." }, 400);
    }
  }),
});

// 3. GET /api/link/:slug - Get link details
http.route({
  pathPrefix: "/api/link/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const userId = await getUserIdFromApiKey(ctx, request);
    if (!userId) {
      return corsResponse({ error: "Unauthorized. Valid Bearer API key required." }, 401);
    }

    const url = new URL(request.url);
    const pathParts = url.pathname.split("/");
    const slug = pathParts[pathParts.length - 1];

    if (!slug || slug === "link") {
      return corsResponse({ error: "Slug is required." }, 400);
    }

    // Check if we are querying the analytics endpoint: /api/link/:slug/analytics
    const isAnalytics = url.pathname.endsWith("/analytics");
    const targetSlug = isAnalytics 
      ? pathParts[pathParts.length - 2] 
      : slug;

    const link = await ctx.runQuery(api.links.get, { slug: targetSlug });
    if (!link) {
      return corsResponse({ error: "Link not found." }, 404);
    }

    if (link.userId !== userId) {
      return corsResponse({ error: "Unauthorized access to this link." }, 403);
    }

    if (isAnalytics) {
      // Return analytics stats
      const stats = await ctx.runQuery(internal.analytics.getStatsInternal, {
        userId,
        linkId: link._id,
        dateRange: "all",
      });
      return corsResponse({ slug: targetSlug, analytics: stats });
    }

    return corsResponse(link);
  }),
});

// 4. DELETE /api/link/:slug - Delete short link
http.route({
  pathPrefix: "/api/link/",
  method: "DELETE",
  handler: httpAction(async (ctx, request) => {
    const userId = await getUserIdFromApiKey(ctx, request);
    if (!userId) {
      return corsResponse({ error: "Unauthorized. Valid Bearer API key required." }, 401);
    }

    const url = new URL(request.url);
    const pathParts = url.pathname.split("/");
    const slug = pathParts[pathParts.length - 1];

    if (!slug || slug === "link") {
      return corsResponse({ error: "Slug is required." }, 400);
    }

    try {
      await ctx.runMutation(internal.links.deleteInternal, { slug, userId });
      return corsResponse({ success: true, message: `Short link /r/${slug} deleted.` });
    } catch (e: any) {
      return corsResponse({ error: e.message || "Failed to delete link." }, 400);
    }
  }),
});

export default http;
