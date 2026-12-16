// Stock Agent — a learning project.
// Web server with no extra frameworks (only Node's built-in http module),
// so you can see exactly how requests and responses work.
//
// Start:  npm start     then open http://localhost:3000

import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { getSettings, saveSettings, getStocks, saveStocks } from "./lib/store.js";
import { analyze } from "./lib/strategy.js";
import { getPortfolio, resetPortfolio, runCycle, valuePortfolio } from "./lib/portfolio.js";
import { reviewWithClaude, tokensUsedToday } from "./lib/agent.js";
import { getSeries } from "./lib/market.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

if (process.env.ANTHROPIC_API_KEY) {
  console.warn("WARNING: ANTHROPIC_API_KEY is set, so Claude calls will be billed to the API, not your Pro plan.");
}

// Keep the last analysis in memory so the UI and paper trading use the same numbers.
let lastAnalysis = null;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 200_000) throw new Error("Request too large");
  }
  return data ? JSON.parse(data) : {};
}

async function currentPrices(portfolio) {
  const prices = {};
  if (lastAnalysis) for (const r of lastAnalysis.rows) prices[r.symbol] = r.metrics.price;
  for (const pos of portfolio.positions) {
    if (prices[pos.symbol] === undefined) {
      try {
        prices[pos.symbol] = (await getSeries(pos.symbol)).price;
      } catch {
        /* keep buy price */
      }
    }
  }
  return prices;
}

const routes = {
  "GET /api/settings": async () => getSettings(),
  "POST /api/settings": async (body) => saveSettings(body),

  "GET /api/stocks": async () => getStocks(),
  "POST /api/stocks": async (body) => saveStocks(body),

  "POST /api/analyze": async () => {
    lastAnalysis = await analyze(getStocks(), getSettings());
    return lastAnalysis;
  },

  "POST /api/claude": async () => {
    if (!lastAnalysis) lastAnalysis = await analyze(getStocks(), getSettings());
    return reviewWithClaude(lastAnalysis, getSettings());
  },

  "GET /api/portfolio": async () => {
    const p = getPortfolio(getSettings());
    return valuePortfolio(p, await currentPrices(p));
  },

  "POST /api/cycle": async () => {
    const settings = getSettings();
    lastAnalysis = await analyze(getStocks(), settings);
    return runCycle(lastAnalysis, settings);
  },

  "POST /api/portfolio/reset": async () => resetPortfolio(getSettings()),

  "GET /api/usage": async () => ({ tokensToday: tokensUsedToday(), limit: getSettings().dailyTokenLimit }),
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      const html = await readFile(path.join(__dirname, "public", "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    const handler = routes[`${req.method} ${url.pathname}`];
    if (!handler) return send(res, 404, { error: "Not found" });

    const body = req.method === "POST" ? await readBody(req) : undefined;
    const result = await handler(body);
    send(res, 200, result);
  } catch (err) {
    console.error(err);
    send(res, 500, { error: err.message ?? String(err) });
  }
});

// 127.0.0.1 = only your own computer can open the app.
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Stock Agent running at http://localhost:${PORT}`);
  if (process.env.MOCK_MARKET === "1") console.log("(MOCK_MARKET=1: using made-up prices)");
});
