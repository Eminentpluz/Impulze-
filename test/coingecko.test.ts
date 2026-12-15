import { test } from "node:test";
import assert from "node:assert/strict";
import { createCoinGecko } from "../src/lib/providers/coingecko.ts";
import { createHttpClient, ProviderError } from "../src/lib/http.ts";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json" },
});

test("CoinGecko search fetches market data in bounded ID batches", async () => {
  const urls: URL[] = [];
  const searchCoins = Array.from({ length: 45 }, (_, i) => ({
    id: `coin-${i}`, symbol: `C${i}`, name: `Coin ${i}`, market_cap_rank: i + 1,
  }));
  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    if (url.pathname.endsWith("/search")) return response({ coins: searchCoins });
    const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    return response(ids.map((id) => ({
      id, symbol: id.toUpperCase(), name: id, market_cap_rank: Number(id.slice(5)) + 1,
      current_price: 1, market_cap: 100, total_volume: 10, price_change_percentage_24h: 2,
    })));
  };
  const http = createHttpClient({
    source: "coingecko", baseUrl: "https://api.coingecko.com/api/v3",
    fetchImpl, minIntervalMs: 0, sleep: async () => {}, retries: 0,
  });
  const provider = createCoinGecko({ key: null, plan: "demo" }, http);
  const result = await provider.searchMarkets("fish");

  assert.equal(result.data.length, 45);
  const marketUrls = urls.filter((url) => url.pathname.endsWith("/coins/markets"));
  assert.equal(marketUrls.length, 3);
  assert.deepEqual(marketUrls.map((url) => (url.searchParams.get("ids") ?? "").split(",").length), [20, 20, 5]);
  assert.ok(marketUrls.every((url) => url.searchParams.get("per_page") === String((url.searchParams.get("ids") ?? "").split(",").length)));
});

test("CoinGecko search retries a 400 market query without optional percentage field", async () => {
  const urls: URL[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    if (url.pathname.endsWith("/search")) return response({ coins: [{ id: "bitcoin", symbol: "btc", name: "Bitcoin", market_cap_rank: 1 }] });
    if (url.searchParams.has("price_change_percentage")) {
      return response({ status: { error_code: 400, error_message: "unsupported optional parameter" } }, 400);
    }
    return response([{ id: "bitcoin", symbol: "btc", name: "Bitcoin", market_cap_rank: 1, current_price: 100 }]);
  };
  const http = createHttpClient({ source: "coingecko", baseUrl: "https://api.coingecko.com/api/v3", fetchImpl, retries: 0, minIntervalMs: 0, sleep: async () => {} });
  const provider = createCoinGecko({ key: null, plan: "demo" }, http);
  const result = await provider.searchMarkets("bitcoin");
  assert.equal(result.data[0]?.id, "bitcoin");
  assert.equal(urls.filter((url) => url.pathname.endsWith("/coins/markets")).length, 2);
  assert.equal(urls[2]?.searchParams.has("price_change_percentage"), false);
});

test("CoinGecko HTTP errors include provider error_message details", async () => {
  const http = createHttpClient({
    source: "coingecko", baseUrl: "https://api.coingecko.com/api/v3",
    fetchImpl: (async () => response({ status: { error_code: 400, error_message: "invalid ids parameter" } }, 400)) as typeof fetch,
    retries: 0, minIntervalMs: 0, sleep: async () => {},
  });
  await assert.rejects(http.get("/coins/markets", { validate: (value) => value }), (error: unknown) =>
    error instanceof ProviderError && error.message.includes("invalid ids parameter"),
  );
});


test("CoinGecko search preserves real catalogue results when market enrichment rejects IDs", async () => {
  const fetchImpl: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/search")) {
      return response({ coins: [
        { id: "fish", symbol: "fish", name: "Fish", market_cap_rank: 500 },
        { id: "fish-token", symbol: "fsh", name: "Fish Token", market_cap_rank: null },
      ] });
    }
    return response({ status: { error_code: 400, error_message: "invalid ids parameter" } }, 400);
  };
  const http = createHttpClient({
    source: "coingecko", baseUrl: "https://api.coingecko.com/api/v3",
    fetchImpl, retries: 0, minIntervalMs: 0, sleep: async () => {},
  });
  const provider = createCoinGecko({ key: null, plan: "demo" }, http);
  const result = await provider.searchMarkets("fish");

  assert.equal(result.data.length, 2);
  assert.equal(result.data[0]?.name, "Fish");
  assert.equal(result.data[0]?.priceUsd, null);
  assert.equal(result.data[1]?.marketCapUsd, null);
  assert.equal(result.meta.source, "coingecko search catalogue");
});
