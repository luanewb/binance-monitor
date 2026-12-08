import {
  WATCHLIST_CATALOG,
  generateWatchlist,
  isValidWatchlistId,
} from "./binance";
import { fetchDelistings } from "./delisting";
import { fetchRestrictedEvents } from "./events";

const APP_VERSION = "2.5.24";

function jsonResponse(
  body: unknown,
  status = 200,
  cacheSeconds = 0
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control":
      cacheSeconds > 0
        ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`
        : "no-store",
  });
  return new Response(JSON.stringify(body), { status, headers });
}

async function withEdgeCache(
  request: Request,
  ctx: ExecutionContext,
  cacheTtlSec: number,
  producer: () => Promise<Response>
): Promise<Response> {
  const url = new URL(request.url);
  const bypass = url.searchParams.get("refresh") === "1";

  // Build normalized cache key without the refresh query parameter
  url.searchParams.delete("refresh");
  const cacheKey = new Request(url.toString(), { method: "GET" });
  const cache = caches.default;

  if (!bypass) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const response = await producer();
  if (response.ok && cacheTtlSec > 0) {
    const responseToCache = response.clone();
    ctx.waitUntil(cache.put(cacheKey, responseToCache));
  }
  return response;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method !== "GET" && request.method !== "HEAD") {
      if (pathname.startsWith("/api/")) {
        return jsonResponse({ error: "Method not allowed" }, 405);
      }
    }

    try {
      // Health & metadata
      if (pathname === "/api/health") {
        return jsonResponse({
          status: "ok",
          worker: "news-binance-tools",
          version: APP_VERSION,
          timestamp: new Date().toISOString(),
        });
      }

      // 1. Restricted Economic Events (USD High Impact)
      if (pathname === "/api/restricted_events") {
        return await withEdgeCache(request, ctx, 900, async () => {
          const events = await fetchRestrictedEvents();
          console.log(
            JSON.stringify({
              level: "info",
              event: "restricted_events_fetched",
              count: events.length,
            })
          );
          return jsonResponse(events, 200, 900);
        });
      }

      // 2. Binance Spot Delistings (No AI)
      if (pathname === "/api/delisting") {
        return await withEdgeCache(request, ctx, 600, async () => {
          const delistings = await fetchDelistings();
          console.log(
            JSON.stringify({
              level: "info",
              event: "delistings_fetched",
              count: delistings.length,
            })
          );
          return jsonResponse(delistings, 200, 600);
        });
      }

      // 3. Watchlist Catalog
      if (pathname === "/api/watchlists") {
        return jsonResponse(
          {
            version: APP_VERSION,
            watchlists: WATCHLIST_CATALOG,
          },
          200,
          300
        );
      }

      // 4. Download Watchlist TXT directly
      if (pathname.startsWith("/api/watchlist/download/")) {
        const name = decodeURIComponent(
          pathname.slice("/api/watchlist/download/".length)
        );
        if (!isValidWatchlistId(name)) {
          return jsonResponse({ error: "Watchlist not found" }, 404);
        }

        return await withEdgeCache(request, ctx, 120, async () => {
          const result = await generateWatchlist(name);
          console.log(
            JSON.stringify({
              level: "info",
              event: "watchlist_downloaded",
              id: result.id,
              count: result.count,
              source: result.source,
            })
          );
          return new Response(result.content, {
            status: 200,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Content-Disposition": `attachment; filename="${result.filename}"`,
              "Cache-Control": "public, max-age=120, s-maxage=120",
            },
          });
        });
      }

      // 5. Scan & Preview Watchlist JSON
      if (pathname.startsWith("/api/watchlist/")) {
        const name = decodeURIComponent(pathname.slice("/api/watchlist/".length));
        if (!isValidWatchlistId(name)) {
          return jsonResponse({ error: "Watchlist not found" }, 404);
        }

        return await withEdgeCache(request, ctx, 120, async () => {
          const result = await generateWatchlist(name);
          console.log(
            JSON.stringify({
              level: "info",
              event: "watchlist_generated",
              id: result.id,
              count: result.count,
              source: result.source,
            })
          );
          return jsonResponse(result, 200, 120);
        });
      }

      if (pathname.startsWith("/api/")) {
        return jsonResponse({ error: "Not found" }, 404);
      }

      // Serve Static Assets (UI)
      return await env.ASSETS.fetch(request);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.error(
        JSON.stringify({
          level: "error",
          event: "request_failed",
          pathname,
          detail,
        })
      );
      return jsonResponse(
        {
          error: "Internal Server Error",
          detail,
        },
        500
      );
    }
  },
} satisfies ExportedHandler<Env>;
