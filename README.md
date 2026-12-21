# Crypto Tracker — Real-Time Price Dashboard

**Trainlyze Web Development • Task 2 • Project 02**

An original, search-first cryptocurrency price tracker built with HTML5, CSS3, vanilla JavaScript, and the **CoinGecko Public REST API**—featuring a clean carbon-slate & mint aesthetic, instant coin search with live autocomplete, and a dedicated Coin Detail page with interactive historical charts.

## Key Features

- **Search-First Experience with Live Autocomplete:** Search any coin by name or symbol (press `/` anytime to focus), pick from instant dropdown suggestions showing live prices & 24h changes, or jump straight in using quick chips (`Bitcoin`, `Ethereum`, `Solana`, `XRP`, `BNB`, `Dogecoin`).
- **Original Dark UI (`Plus Jakarta Sans` + `JetBrains Mono`):** Matte carbon-slate surfaces (`#0b0e14`) with crisp teal-mint accents (`#2dd4bf`) and aligned tabular numbers.
- **Working Navigation Tabs:** Switch seamlessly between **Markets**, **Movers** (sorted by biggest 24h swings), and your saved **Watchlist**.
- **Clean Live Market Table:** Displays Watchlist star, Rank, Asset logo/name/symbol, Price, color-coded 24h Change pill, inline 7d SVG sparkline, Market Cap, and 24h Volume—plus **Gainers/Losers** filtering and sorting with zero extra API calls.
- **Dedicated Coin Detail Page:** Clicking any coin opens a full page featuring:
  - Interactive dark-mode SVG historical price chart (`24H`, `7D`, `14D`, `30D`, `90D`) that adapts color (teal-mint when up, coral when down) with hover crosshair & tooltip
  - 24h Low–High visual range bar
  - Two-way **Quick Converter** (`Coin ⇄ USD / EUR / INR / GBP`)
  - Detailed stats grid (Market Cap, 24h Volume, Circulating Supply, Total/Max Supply, ATH & ATL with % distance)
- **Rate-Limit Resilience:** Smart `localStorage` snapshot cache fallback, loading state, and retry notice if CoinGecko temporarily returns `HTTP 429`.

## Folder Structure

```text
crypto-price-tracker/
├── index.html      # Markets view, Search dropdown & dedicated Coin Detail view
├── style.css       # Original carbon-slate + mint design system & responsive styles
├── script.js       # CoinGecko REST API engine, SVG charts, converter & watchlist
├── vercel.json     # Vercel deployment config
└── README.md       # Documentation & deployment guide
```

## Run Locally

Open `index.html` with VS Code **Live Server**, or run:

```bash
npx serve .
```

## Push to GitHub & Deploy on Vercel

```bash
git init
git add .
git commit -m "feat: build real-time crypto price tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

Import the repository on [vercel.com](https://vercel.com), leave the framework preset as **Other**, and click **Deploy**.
