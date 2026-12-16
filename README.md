# Stock Agent (learning project)

A small Node.js web app that scores US stocks from the last year of real prices,
paper-trades them with pretend money using your rules, and asks Claude (on your Pro plan)
to explain the top picks. It only suggests stocks you have confirmed are available on nsave.

**It never connects to your nsave account.** Any real trade you place yourself in the nsave app.
This is research, not financial advice.

## Run it

```powershell
cd "D:\Rabea Tahir\rabea\Agentsproject\stock-agent"
npm install
npm start
```

Open **http://localhost:3000** in your browser. Stop it with `Ctrl + C`.

No internet, or just want to try the screens? `npm run mock` uses made-up prices.

Claude reviews need Claude Code installed and signed in with your Pro account
(`npm install -g @anthropic-ai/claude-code`, then `claude` → `/login`).
Don't set `ANTHROPIC_API_KEY`, or it bills the API instead of your Pro plan.

## How to use it

1. **Settings**: goal (short or long term), budget, max per stock, how many stocks, hold days,
   stop-loss, take-profit, minimum score. Set the nsave fee per trade to nsave's real fee.
2. **Stocks on nsave**: search each ticker in the nsave app. If you can buy it, tick **On nsave**.
   Tick **Shariah** if nsave shows it as Shariah-compliant. Add new tickers at the bottom. **Save stock list.**
3. **Analyze stocks**: see each stock's score and numbers.
4. **Ask Claude**: a short note on each top pick and its main risk (uses your Pro limit, capped daily).
5. **Run paper trading cycle**: once a day at most. It sells anything that hit a rule, then buys the best eligible stocks.
6. **Suggested trades**: what the paper portfolio just did. After a few weeks, compare its results with
   simply holding an S&P 500 ETF before trusting it with real money.

Changed your budget? Click **Reset portfolio** to start the paper money again with the new amount.

## How the score works (lib/strategy.js)

Each stock is ranked against the others in your list on each measure, then the ranks are weighted:

| Goal | What counts most |
|---|---|
| Short-term | 1-month return 35%, 3-month return 25%, price vs 50-day average 20%, low volatility 20% |
| Long-term | 12-month return 30%, 6-month return 25%, low volatility 25%, small worst drop 20% |

A stock down more than 15% in the last month has its score halved.
After a stop-loss, the stock isn't re-bought until a full hold period has passed.

## Files

| File | What it does |
|---|---|
| `server.js` | Web server and API routes (built-in `http`, no framework) |
| `lib/market.js` | Fetches daily prices (Yahoo Finance public chart data) and computes returns, volatility, drops |
| `lib/strategy.js` | Turns the numbers into a 0–100 score for your goal |
| `lib/portfolio.js` | Paper trading: sell rules, buying, profit/loss |
| `lib/agent.js` | The Claude agent (Agent SDK, Haiku model, daily token cap) |
| `lib/store.js` | Saves settings, stock list and portfolio as JSON in `data/` |
| `public/index.html` | The web page |

## Limits to know

- Price data comes from Yahoo Finance's free, unofficial endpoint. It can be delayed, change or stop working.
- Scores use past prices only, not earnings or news (Claude's optional news search adds a little).
- Past performance doesn't predict future returns. Most short-term strategies don't beat just holding an index fund.
