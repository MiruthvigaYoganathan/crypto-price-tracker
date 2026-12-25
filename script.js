/**
 * Crypto Tracker — Real-Time Crypto Price Tracker
 * Clean search-first market explorer + dedicated coin detail chart page.
 * Powered by CoinGecko Public REST API with smart localStorage caching.
 */

const CURRENCIES = {
  usd: { symbol: "$", locale: "en-US", code: "USD" },
  eur: { symbol: "€", locale: "de-DE", code: "EUR" },
  inr: { symbol: "₹", locale: "en-IN", code: "INR" },
  gbp: { symbol: "£", locale: "en-GB", code: "GBP" },
};

const STORAGE_KEYS = {
  currency: "crypto_tracker_currency",
  watchlist: "crypto_tracker_watchlist",
  cache: "crypto_tracker_cache_v1_",
};

const state = {
  currency: localStorage.getItem(STORAGE_KEYS.currency) || "usd",
  tab: "markets", // markets | trending | watchlist
  filter: "all", // all | gainers | losers
  sort: "rank_asc",
  showAll: false,
  coins: [],
  watchlist: new Set(readJson(STORAGE_KEYS.watchlist, ["bitcoin", "ethereum", "solana"])),
  selectedCoin: null,
  chartDays: 14,
  chartSeries: [],
  isFetching: false,
};

const el = {
  brandBtn: document.getElementById("brandBtn"),
  tabBtns: document.querySelectorAll(".tab-btn"),
  navWatchCount: document.getElementById("navWatchCount"),
  syncIndicator: document.getElementById("syncIndicator"),
  syncLabel: document.getElementById("syncLabel"),
  currencySelect: document.getElementById("currencySelect"),
  refreshBtn: document.getElementById("refreshBtn"),

  noticeBar: document.getElementById("noticeBar"),
  noticeText: document.getElementById("noticeText"),
  retryBtn: document.getElementById("retryBtn"),
  dismissNoticeBtn: document.getElementById("dismissNoticeBtn"),
  loadingView: document.getElementById("loadingView"),

  // Markets view
  marketsView: document.getElementById("marketsView"),
  heroSection: document.getElementById("heroSection"),
  pulseStrip: document.getElementById("pulseStrip"),
  tabBanner: document.getElementById("tabBanner"),
  tabBannerTitle: document.getElementById("tabBannerTitle"),
  tabBannerSub: document.getElementById("tabBannerSub"),
  tabBannerBackBtn: document.getElementById("tabBannerBackBtn"),
  searchContainer: document.getElementById("searchContainer"),
  searchForm: document.getElementById("searchForm"),
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  searchDropdown: document.getElementById("searchDropdown"),
  quickChips: document.querySelectorAll(".quick-chip"),

  pulseCap: document.getElementById("pulseCap"),
  pulseVol: document.getElementById("pulseVol"),
  pulseGainerBtn: document.getElementById("pulseGainerBtn"),
  pulseGainerName: document.getElementById("pulseGainerName"),
  pulseGainerPct: document.getElementById("pulseGainerPct"),
  pulseBreadth: document.getElementById("pulseBreadth"),
  pulseBreadthLabel: document.getElementById("pulseBreadthLabel"),

  filterPills: document.querySelectorAll(".filter-pill"),
  showingText: document.getElementById("showingText"),
  sortSelect: document.getElementById("sortSelect"),
  tableBody: document.getElementById("tableBody"),
  emptyState: document.getElementById("emptyState"),
  emptyTitle: document.getElementById("emptyTitle"),
  emptyText: document.getElementById("emptyText"),
  resetBtn: document.getElementById("resetBtn"),
  expandWrap: document.getElementById("expandWrap"),
  expandBtn: document.getElementById("expandBtn"),

  // Detail view
  detailView: document.getElementById("detailView"),
  backBtn: document.getElementById("backBtn"),
  detailWatchBtn: document.getElementById("detailWatchBtn"),
  detailImg: document.getElementById("detailImg"),
  detailName: document.getElementById("detailName"),
  detailSymbol: document.getElementById("detailSymbol"),
  detailRank: document.getElementById("detailRank"),
  detailPrice: document.getElementById("detailPrice"),
  detail24hBadge: document.getElementById("detail24hBadge"),
  detail7dText: document.getElementById("detail7dText"),

  tfBtns: document.querySelectorAll(".tf-btn"),
  chartSubtitle: document.getElementById("chartSubtitle"),
  chartStage: document.getElementById("chartStage"),
  detailChart: document.getElementById("detailChart"),
  chartTooltip: document.getElementById("chartTooltip"),
  tipPrice: document.getElementById("tipPrice"),
  tipDate: document.getElementById("tipDate"),

  detailLow: document.getElementById("detailLow"),
  detailHigh: document.getElementById("detailHigh"),
  rangeFill: document.getElementById("rangeFill"),
  rangeMarker: document.getElementById("rangeMarker"),

  convCoinLabel: document.getElementById("convCoinLabel"),
  convCoinInput: document.getElementById("convCoinInput"),
  convRateText: document.getElementById("convRateText"),
  convFiatLabel: document.getElementById("convFiatLabel"),
  convFiatInput: document.getElementById("convFiatInput"),

  mCap: document.getElementById("mCap"),
  mVol: document.getElementById("mVol"),
  mCirc: document.getElementById("mCirc"),
  mTotal: document.getElementById("mTotal"),
  mAth: document.getElementById("mAth"),
  mAthDelta: document.getElementById("mAthDelta"),
  mAtl: document.getElementById("mAtl"),
  mAtlDelta: document.getElementById("mAtlDelta"),
};

// Helpers
function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function escapeHtml(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cMeta() {
  return CURRENCIES[state.currency] || CURRENCIES.usd;
}

function fmtPrice(val) {
  if (typeof val !== "number" || Number.isNaN(val)) return "—";
  const m = cMeta();
  const abs = Math.abs(val);
  const digits = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  return `${m.symbol}${val.toLocaleString(m.locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function fmtCompact(val) {
  if (typeof val !== "number" || Number.isNaN(val)) return "—";
  const m = cMeta();
  const abs = Math.abs(val);
  if (abs >= 1e12) return `${m.symbol}${(val / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${m.symbol}${(val / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${m.symbol}${(val / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${m.symbol}${(val / 1e3).toFixed(2)}K`;
  return `${m.symbol}${val.toFixed(2)}`;
}

function fmtSupply(val, sym) {
  if (typeof val !== "number" || Number.isNaN(val)) return "Unlimited";
  const abs = Math.abs(val);
  let num = Math.round(val).toLocaleString();
  if (abs >= 1e9) num = `${(val / 1e9).toFixed(2)}B`;
  else if (abs >= 1e6) num = `${(val / 1e6).toFixed(2)}M`;
  else if (abs >= 1e3) num = `${(val / 1e3).toFixed(1)}K`;
  return `${num} ${String(sym || "").toUpperCase()}`;
}

function fmtPct(val) {
  if (typeof val !== "number" || Number.isNaN(val)) return "—";
  return `${val >= 0 ? "+" : ""}${val.toFixed(2)}%`;
}

function fmtAxis(val) {
  if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `${(val / 1e3).toFixed(1)}k`;
  if (val >= 10) return val.toFixed(0);
  if (val >= 1) return val.toFixed(2);
  return val.toFixed(4);
}

function setSyncStatus(mode, text) {
  el.syncIndicator.classList.remove("is-cached", "is-error");
  if (mode === "cached") el.syncIndicator.classList.add("is-cached");
  if (mode === "error") el.syncIndicator.classList.add("is-error");
  el.syncLabel.textContent = text;
}

function showNotice(message, isError = false) {
  el.noticeText.textContent = message;
  el.noticeBar.classList.toggle("is-error", isError);
  el.noticeBar.classList.remove("hidden");
}

function hideNotice() {
  el.noticeBar.classList.add("hidden");
}

function saveWatchlist() {
  localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify([...state.watchlist]));
  el.navWatchCount.textContent = String(state.watchlist.size);
}

function toggleWatchlist(coinId) {
  if (state.watchlist.has(coinId)) state.watchlist.delete(coinId);
  else state.watchlist.add(coinId);
  saveWatchlist();
  if (state.tab === "watchlist") {
    el.tabBannerSub.textContent = `Tracking ${state.watchlist.size} saved coin${state.watchlist.size === 1 ? "" : "s"}. Click the ★ icon next to any coin to add or remove it.`;
  }
  renderTable();
  syncDetailWatchBtn();
}

function syncDetailWatchBtn() {
  if (!state.selectedCoin) return;
  const active = state.watchlist.has(state.selectedCoin.id);
  el.detailWatchBtn.classList.toggle("active", active);
  el.detailWatchBtn.textContent = active ? "★ Watching" : "☆ Watchlist";
}

function findCoin(id) {
  return state.coins.find((c) => c.id === id) || null;
}

// Inline SVG Sparkline
function sparkSvg(prices, isGain) {
  if (!Array.isArray(prices) || prices.length < 2) return "";
  const step = Math.max(1, Math.floor(prices.length / 24));
  const pts = prices.filter((_, i) => i % step === 0 || i === prices.length - 1);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const w = 110;
  const h = 36;
  const pad = 4;

  const d = pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = pad + (1 - (p - min) / span) * (h - pad * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const color = isGain ? "#34d399" : "#fb7185";
  return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true"><path d="${d}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

// Cache helpers
function writeCache(currency, coins) {
  try {
    localStorage.setItem(
      `${STORAGE_KEYS.cache}${currency}`,
      JSON.stringify({ savedAt: Date.now(), coins })
    );
  } catch {
    // Ignore quota limits
  }
}

function readCache(currency) {
  const data = readJson(`${STORAGE_KEYS.cache}${currency}`, null);
  return data && Array.isArray(data.coins) && data.coins.length ? data : null;
}

// Fetch live markets from CoinGecko REST API
const SPOT_SYNC_SYMBOLS = ["BTC", "ETH", "SOL", "XRP", "DOGE", "ADA", "LTC", "AVAX", "LINK", "BCH", "DOT"];

async function syncTopSpotPrices() {
  if (!state.coins.length) return;
  const targets = state.coins.filter((c) => SPOT_SYNC_SYMBOLS.includes(String(c.symbol || "").toUpperCase()));
  if (!targets.length) return;

  let updated = 0;
  await Promise.allSettled(
    targets.map(async (coin) => {
      const spot = await fetchCoinbaseSpot(coin.symbol, state.currency);
      if (spot) {
        coin.current_price = spot;
        updated++;
      }
    })
  );

  if (updated > 0) {
    state.lastFetchedAt = Date.now();
    const stamp = new Date(state.lastFetchedAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setSyncStatus("live", `Spot · ${stamp}`);
    renderTable();
    if (state.selectedCoin) {
      const fresh = findCoin(state.selectedCoin.id);
      if (fresh) {
        state.selectedCoin = fresh;
        el.detailPrice.textContent = fmtPrice(fresh.current_price);
        el.convRateText.textContent = `1 ${fresh.symbol.toUpperCase()} = ${fmtPrice(fresh.current_price)}`;
        syncConverterFromCoin();
      }
    }
  }
}

async function fetchMarkets() {
  if (state.isFetching) return;
  state.isFetching = true;
  hideNotice();
  el.refreshBtn.classList.add("spinning");

  if (!state.coins.length) {
    el.loadingView.classList.remove("hidden");
    el.marketsView.classList.add("hidden");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const url =
      `https://api.coingecko.com/api/v3/coins/markets` +
      `?vs_currency=${encodeURIComponent(state.currency)}` +
      `&order=market_cap_desc&per_page=30&page=1` +
      `&sparkline=true&price_change_percentage=24h,7d` +
      `&precision=full&_ts=${Date.now()}`;

    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (res.status === 429) {
      throw new Error("CoinGecko rate limit hit. Please wait 30–60s and press Retry.");
    }
    if (!res.ok) {
      throw new Error(`Could not fetch live market rates (HTTP ${res.status}).`);
    }

    const data = await res.json();
    if (!Array.isArray(data) || !data.length) {
      throw new Error("Received empty market data from CoinGecko.");
    }

    state.coins = data;
    state.lastFetchedAt = Date.now();
    writeCache(state.currency, data);
    const stamp = new Date(state.lastFetchedAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setSyncStatus("live", `Live · ${stamp}`);

    renderPulse();
    renderTable();
    syncTopSpotPrices();

    if (state.selectedCoin) {
      const fresh = findCoin(state.selectedCoin.id);
      if (fresh) {
        state.selectedCoin = fresh;
        fillDetailMetrics(fresh);
        syncDetailSpotPrice(fresh);
        loadChart(fresh.id, state.chartDays);
      }
    }
  } catch (err) {
    const cached = readCache(state.currency);
    const msg =
      err.name === "AbortError"
        ? "Request timed out while contacting CoinGecko."
        : err.message || "Unable to load live crypto prices.";

    if (cached) {
      state.coins = cached.coins;
      const t = new Date(cached.savedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      setSyncStatus("cached", "Cached");
      showNotice(`${msg} Displaying your cached snapshot from ${t}.`, false);
      renderPulse();
      renderTable();
    } else {
      setSyncStatus("error", "Offline");
      showNotice(msg, true);
    }
  } finally {
    clearTimeout(timeout);
    state.isFetching = false;
    el.loadingView.classList.add("hidden");
    el.refreshBtn.classList.remove("spinning");
    if (!state.selectedCoin) {
      el.marketsView.classList.remove("hidden");
    }
  }
}

// Render Market Pulse Strip
function renderPulse() {
  if (!state.coins.length) return;
  const totalCap = state.coins.reduce((s, c) => s + (c.market_cap || 0), 0);
  const totalVol = state.coins.reduce((s, c) => s + (c.total_volume || 0), 0);
  const gainers = state.coins.filter((c) => (c.price_change_percentage_24h ?? 0) >= 0).length;
  const losers = state.coins.length - gainers;

  const best = [...state.coins].sort(
    (a, b) => (b.price_change_percentage_24h ?? -999) - (a.price_change_percentage_24h ?? -999)
  )[0];

  el.pulseCap.textContent = fmtCompact(totalCap);
  el.pulseVol.textContent = fmtCompact(totalVol);
  el.pulseBreadth.textContent = `${gainers} / ${losers}`;
  el.pulseBreadthLabel.textContent = gainers >= losers ? "Bullish bias" : "Bearish bias";

  if (best) {
    el.pulseGainerName.textContent = best.symbol.toUpperCase();
    el.pulseGainerPct.textContent = fmtPct(best.price_change_percentage_24h);
    el.pulseGainerBtn.dataset.coinId = best.id;
    el.pulseGainerBtn.disabled = false;
  }
}

// Build filtered & sorted list
function getFilteredCoins() {
  const q = el.searchInput.value.trim().toLowerCase();

  let list = state.coins.filter((c) => {
    if (q && !c.name.toLowerCase().includes(q) && !c.symbol.toLowerCase().includes(q)) {
      return false;
    }
    if (state.tab === "watchlist" && !state.watchlist.has(c.id)) {
      return false;
    }
    const chg = c.price_change_percentage_24h ?? 0;
    if (state.filter === "gainers" && chg < 0) return false;
    if (state.filter === "losers" && chg >= 0) return false;
    return true;
  });

  list = [...list];
  if (state.tab === "trending" && state.sort === "rank_asc") {
    list.sort(
      (a, b) =>
        Math.abs(b.price_change_percentage_24h ?? 0) -
        Math.abs(a.price_change_percentage_24h ?? 0)
    );
  } else {
    switch (state.sort) {
      case "price_desc":
        list.sort((a, b) => (b.current_price ?? 0) - (a.current_price ?? 0));
        break;
      case "price_asc":
        list.sort((a, b) => (a.current_price ?? 0) - (b.current_price ?? 0));
        break;
      case "change_desc":
        list.sort((a, b) => (b.price_change_percentage_24h ?? -999) - (a.price_change_percentage_24h ?? -999));
        break;
      case "change_asc":
        list.sort((a, b) => (a.price_change_percentage_24h ?? 999) - (b.price_change_percentage_24h ?? 999));
        break;
      case "volume_desc":
        list.sort((a, b) => (b.total_volume ?? 0) - (a.total_volume ?? 0));
        break;
      default:
        list.sort((a, b) => (a.market_cap_rank ?? 999) - (b.market_cap_rank ?? 999));
        break;
    }
  }

  return list;
}

// Render Table
function renderTable() {
  const fullList = getFilteredCoins();
  const limit = state.showAll ? fullList.length : 12;
  const rows = fullList.slice(0, limit);

  el.showingText.textContent = `Showing ${rows.length} of ${fullList.length}`;

  if (!rows.length) {
    el.tableBody.innerHTML = "";
    el.expandWrap.classList.add("hidden");
    if (state.tab === "watchlist") {
      el.emptyTitle.textContent = "Your watchlist is empty";
      el.emptyText.textContent = "Click the ☆ star next to any coin to keep track of it here.";
    } else {
      el.emptyTitle.textContent = "No matching coins";
      el.emptyText.textContent = "Try searching another name or symbol (like BTC, ETH, or SOL).";
    }
    el.emptyState.classList.remove("hidden");
    return;
  }

  el.emptyState.classList.add("hidden");

  el.tableBody.innerHTML = rows
    .map((c) => {
      const chg = c.price_change_percentage_24h ?? 0;
      const isGain = chg >= 0;
      const starred = state.watchlist.has(c.id);

      return `
        <tr data-coin-id="${escapeHtml(c.id)}">
          <td class="col-star">
            <button type="button" class="star-btn ${starred ? "active" : ""}" data-star-id="${escapeHtml(c.id)}" aria-label="${starred ? "Remove from watchlist" : "Add to watchlist"}">
              ${starred ? "★" : "☆"}
            </button>
          </td>
          <td class="col-rank">${c.market_cap_rank ?? "—"}</td>
          <td>
            <div class="asset-cell">
              <img src="${escapeHtml(c.image)}" alt="" loading="lazy" />
              <div>
                <div class="asset-name">${escapeHtml(c.name)}</div>
                <div class="asset-sym">${escapeHtml(c.symbol)}</div>
              </div>
            </div>
          </td>
          <td class="num">${fmtPrice(c.current_price)}</td>
          <td class="num">
            <span class="change-pill ${isGain ? "gain" : "loss"}">
              ${isGain ? "▲" : "▼"} ${fmtPct(chg)}
            </span>
          </td>
          <td class="num col-spark">${sparkSvg(c.sparkline_in_7d?.price, isGain)}</td>
          <td class="num col-cap">${fmtCompact(c.market_cap)}</td>
          <td class="num col-vol">${fmtCompact(c.total_volume)}</td>
        </tr>
      `;
    })
    .join("");

  if (fullList.length > 12) {
    el.expandWrap.classList.remove("hidden");
    el.expandBtn.textContent = state.showAll ? "Show fewer coins" : `Show all ${fullList.length} coins`;
  } else {
    el.expandWrap.classList.add("hidden");
  }
}

// Instant Search Autocomplete Dropdown
function renderSearchDropdown() {
  const q = el.searchInput.value.trim().toLowerCase();
  el.clearSearchBtn.classList.toggle("hidden", !q);

  if (!q) {
    el.searchDropdown.classList.add("hidden");
    return;
  }

  const matches = state.coins
    .filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q))
    .slice(0, 6);

  if (!matches.length) {
    el.searchDropdown.innerHTML = `<div class="suggest-empty">No coins match "${escapeHtml(el.searchInput.value.trim())}"</div>`;
  } else {
    el.searchDropdown.innerHTML = matches
      .map((c) => {
        const chg = c.price_change_percentage_24h ?? 0;
        const cls = chg >= 0 ? "gain-text" : "loss-text";
        return `
          <button type="button" class="suggest-item" role="option" data-jump-id="${escapeHtml(c.id)}">
            <span class="suggest-left">
              <img src="${escapeHtml(c.image)}" alt="" />
              <span>
                <span class="suggest-name">${escapeHtml(c.name)}</span>
                <span class="suggest-sym">${escapeHtml(c.symbol)}</span>
              </span>
            </span>
            <span class="suggest-right">
              <div>${fmtPrice(c.current_price)}</div>
              <div class="${cls}">${fmtPct(chg)}</div>
            </span>
          </button>
        `;
      })
      .join("");
  }

  el.searchDropdown.classList.remove("hidden");
}

// Switch active tab content cleanly (Markets / Movers / Watchlist)
function applyTabLayout() {
  const isMarkets = state.tab === "markets";
  el.heroSection.classList.toggle("hidden", !isMarkets);
  el.pulseStrip.classList.toggle("hidden", !isMarkets);
  el.tabBanner.classList.toggle("hidden", isMarkets);

  el.tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));

  if (state.tab === "trending") {
    el.tabBannerTitle.textContent = "Top Movers (24h)";
    el.tabBannerSub.textContent = "Coins ranked by the largest 24-hour price swings — biggest gainers and losers first.";
    state.filter = "all";
    state.sort = "rank_asc";
    el.sortSelect.value = state.sort;
    el.filterPills.forEach((p) => p.classList.toggle("active", p.dataset.filter === "all"));
    state.showAll = true;
  } else if (state.tab === "watchlist") {
    el.tabBannerTitle.textContent = "Your Watchlist";
    el.tabBannerSub.textContent = `Tracking ${state.watchlist.size} saved coin${state.watchlist.size === 1 ? "" : "s"}. Click the ★ icon next to any coin to add or remove it.`;
    state.filter = "all";
    el.filterPills.forEach((p) => p.classList.toggle("active", p.dataset.filter === "all"));
    state.showAll = true;
  } else {
    state.showAll = false;
  }
}

// View Navigation
function showMarketsView() {
  state.selectedCoin = null;
  el.detailView.classList.add("hidden");
  el.marketsView.classList.remove("hidden");
  applyTabLayout();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function fetchCoinbaseSpot(symbol, currency) {
  const sym = String(symbol || "").toUpperCase();
  const cur = String(currency || "usd").toUpperCase();
  if (!sym) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://api.coinbase.com/v2/prices/${encodeURIComponent(sym)}-${encodeURIComponent(cur)}/spot?_ts=${Date.now()}`,
      { signal: controller.signal, cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const amount = Number.parseFloat(json?.data?.amount);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function syncDetailSpotPrice(coin) {
  const spot = await fetchCoinbaseSpot(coin.symbol, state.currency);
  if (!spot || state.selectedCoin?.id !== coin.id) return;

  coin.current_price = spot;
  el.detailPrice.textContent = fmtPrice(spot);
  el.convRateText.textContent = `1 ${coin.symbol.toUpperCase()} = ${fmtPrice(spot)}`;
  syncConverterFromCoin();

  const stamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  setSyncStatus("live", `Spot · ${stamp}`);
  renderTable();
}

function openCoinDetail(coinId) {
  const coin = findCoin(coinId);
  if (!coin) return;

  state.selectedCoin = coin;
  el.searchDropdown.classList.add("hidden");
  el.marketsView.classList.add("hidden");
  el.detailView.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });

  fillDetailMetrics(coin);
  syncDetailSpotPrice(coin);
  loadChart(coin.id, state.chartDays);
}

function fillDetailMetrics(c) {
  el.detailImg.src = c.image;
  el.detailImg.alt = `${c.name} emblem`;
  el.detailName.textContent = c.name;
  el.detailSymbol.textContent = c.symbol.toUpperCase();
  el.detailRank.textContent = `Rank #${c.market_cap_rank ?? "—"}`;
  el.detailPrice.textContent = fmtPrice(c.current_price);

  const chg24 = c.price_change_percentage_24h ?? 0;
  el.detail24hBadge.className = `change-pill ${chg24 >= 0 ? "gain" : "loss"}`;
  el.detail24hBadge.textContent = `${chg24 >= 0 ? "▲" : "▼"} ${fmtPct(chg24)} (24h)`;

  const chg7 = c.price_change_percentage_7d_in_currency;
  const c7Class = typeof chg7 === "number" ? (chg7 >= 0 ? "gain-text" : "loss-text") : "";
  el.detail7dText.innerHTML = `7d: <span class="${c7Class}">${fmtPct(chg7)}</span>`;

  el.detailLow.textContent = fmtPrice(c.low_24h);
  el.detailHigh.textContent = fmtPrice(c.high_24h);
  const pos =
    typeof c.low_24h === "number" && typeof c.high_24h === "number" && c.high_24h > c.low_24h
      ? Math.max(0, Math.min(100, ((c.current_price - c.low_24h) / (c.high_24h - c.low_24h)) * 100))
      : 50;
  el.rangeFill.style.width = `${pos.toFixed(1)}%`;
  el.rangeMarker.style.left = `${pos.toFixed(1)}%`;

  // Converter defaults
  el.convCoinLabel.textContent = c.symbol.toUpperCase();
  el.convFiatLabel.textContent = cMeta().code;
  el.convRateText.textContent = `1 ${c.symbol.toUpperCase()} = ${fmtPrice(c.current_price)}`;
  syncConverterFromCoin();

  // Metrics
  el.mCap.textContent = fmtCompact(c.market_cap);
  el.mVol.textContent = fmtCompact(c.total_volume);
  el.mCirc.textContent = fmtSupply(c.circulating_supply, c.symbol);
  el.mTotal.textContent = c.max_supply ? fmtSupply(c.max_supply, c.symbol) : fmtSupply(c.total_supply, c.symbol);

  el.mAth.textContent = fmtPrice(c.ath);
  el.mAthDelta.textContent = `${fmtPct(c.ath_change_percentage)} from peak`;
  el.mAthDelta.className = `metric-sub mono ${(c.ath_change_percentage ?? 0) >= 0 ? "gain-text" : "loss-text"}`;

  el.mAtl.textContent = fmtPrice(c.atl);
  el.mAtlDelta.textContent = `${fmtPct(c.atl_change_percentage)} from low`;
  el.mAtlDelta.className = `metric-sub mono ${(c.atl_change_percentage ?? 0) >= 0 ? "gain-text" : "loss-text"}`;

  syncDetailWatchBtn();
}

function syncConverterFromCoin() {
  if (!state.selectedCoin) return;
  const qty = Number.parseFloat(el.convCoinInput.value);
  if (Number.isNaN(qty) || qty < 0) {
    el.convFiatInput.value = "";
    return;
  }
  const res = qty * (state.selectedCoin.current_price || 0);
  el.convFiatInput.value = res >= 1 ? res.toFixed(2) : res.toFixed(6);
}

function syncConverterFromFiat() {
  if (!state.selectedCoin || !state.selectedCoin.current_price) return;
  const fiat = Number.parseFloat(el.convFiatInput.value);
  if (Number.isNaN(fiat) || fiat < 0) {
    el.convCoinInput.value = "";
    return;
  }
  const qty = fiat / state.selectedCoin.current_price;
  el.convCoinInput.value = qty >= 1 ? qty.toFixed(4) : qty.toFixed(6);
}

// Historical Chart Fetch & Render (dark-mode gradient SVG)
async function loadChart(coinId, days) {
  el.chartStage.style.opacity = "0.55";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const interval = days <= 1 ? "" : "&interval=daily";
    const url =
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/market_chart` +
      `?vs_currency=${encodeURIComponent(state.currency)}&days=${days}${interval}&_ts=${Date.now()}`;

    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error("Chart endpoint busy");
    const json = await res.json();
    if (!Array.isArray(json.prices) || json.prices.length < 2) throw new Error("No series");

    renderDetailChart(json.prices, days);
  } catch {
    const spark = state.selectedCoin?.sparkline_in_7d?.price || [];
    if (spark.length >= 2) {
      const now = Date.now();
      const step = (7 * 86400000) / (spark.length - 1);
      renderDetailChart(
        spark.map((p, i) => [now - (spark.length - 1 - i) * step, p]),
        7
      );
      el.chartSubtitle.textContent = "Showing cached 7-day trend snapshot";
    } else {
      state.chartSeries = [];
      el.detailChart.innerHTML = `<text x="350" y="140" text-anchor="middle" fill="#667085" font-size="14">Historical chart unavailable right now.</text>`;
    }
  } finally {
    clearTimeout(timer);
    el.chartStage.style.opacity = "1";
  }
}

function renderDetailChart(series, days) {
  const W = 700;
  const H = 280;
  const padL = 64;
  const padR = 18;
  const padT = 24;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const prices = series.map((p) => p[1]);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const margin = (rawMax - rawMin || rawMax * 0.04 || 1) * 0.08;
  const minV = rawMin - margin;
  const maxV = rawMax + margin;
  const span = maxV - minV || 1;

  const first = prices[0];
  const last = prices[prices.length - 1];
  const pctRange = first > 0 ? ((last - first) / first) * 100 : 0;
  const isUp = pctRange >= 0;
  const lineColor = isUp ? "#2dd4bf" : "#fb7185";

  el.chartSubtitle.innerHTML = `Change over ${days === 1 ? "24H" : `${days}D`}: <strong class="${isUp ? "gain-text" : "loss-text"} mono">${fmtPct(pctRange)}</strong>`;

  const pts = series.map(([ts, price], i) => {
    const x = padL + (i / (series.length - 1)) * plotW;
    const y = padT + (1 - (price - minV) / span) * plotH;
    return { x, y, ts, price };
  });

  state.chartSeries = pts;

  let grid = "";
  for (let i = 0; i <= 4; i++) {
    const r = i / 4;
    const y = padT + r * plotH;
    const v = maxV - r * span;
    grid += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="4 6" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#667085" font-size="11" font-family="JetBrains Mono, monospace">${fmtAxis(v)}</text>
    `;
  }

  let xLabels = "";
  const xCount = Math.min(5, pts.length);
  for (let i = 0; i < xCount; i++) {
    const idx = Math.round((i / (xCount - 1 || 1)) * (pts.length - 1));
    const p = pts[idx];
    const dt = new Date(p.ts);
    const label =
      days <= 1
        ? dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : dt.toLocaleDateString([], { month: "short", day: "numeric" });
    xLabels += `<text x="${p.x.toFixed(1)}" y="${H - 11}" text-anchor="middle" fill="#667085" font-size="11" font-family="JetBrains Mono, monospace">${label}</text>`;
  }

  const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${padL},${padT + plotH} Z`;

  el.detailChart.innerHTML = `
    <defs>
      <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${lineColor}" stop-opacity="0.28" />
        <stop offset="100%" stop-color="${lineColor}" stop-opacity="0.0" />
      </linearGradient>
    </defs>
    ${grid}
    ${xLabels}
    <path d="${areaD}" fill="url(#priceAreaGrad)" />
    <path d="${lineD}" fill="none" stroke="${lineColor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
    <line id="cLine" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="3 4" visibility="hidden" />
    <circle id="cDot" cx="0" cy="0" r="5" fill="${lineColor}" stroke="#f3f5f8" stroke-width="2" visibility="hidden" />
  `;
}

// Chart Hover Tooltip
el.chartStage.addEventListener("pointermove", (e) => {
  if (!state.chartSeries.length) return;
  const rect = el.chartStage.getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * 700;

  let nearest = state.chartSeries[0];
  let best = Math.abs(nearest.x - relX);
  for (let i = 1; i < state.chartSeries.length; i++) {
    const d = Math.abs(state.chartSeries[i].x - relX);
    if (d < best) {
      best = d;
      nearest = state.chartSeries[i];
    }
  }

  const cLine = document.getElementById("cLine");
  const cDot = document.getElementById("cDot");
  if (cLine && cDot) {
    cLine.setAttribute("x1", nearest.x.toFixed(1));
    cLine.setAttribute("x2", nearest.x.toFixed(1));
    cLine.setAttribute("visibility", "visible");
    cDot.setAttribute("cx", nearest.x.toFixed(1));
    cDot.setAttribute("cy", nearest.y.toFixed(1));
    cDot.setAttribute("visibility", "visible");
  }

  const dt = new Date(nearest.ts);
  el.tipPrice.textContent = fmtPrice(nearest.price);
  el.tipDate.textContent =
    state.chartDays <= 1
      ? dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : dt.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

  const tipLeft = Math.min(rect.width - 140, Math.max(10, (nearest.x / 700) * rect.width + 12));
  el.chartTooltip.style.left = `${tipLeft}px`;
  el.chartTooltip.classList.remove("hidden");
});

el.chartStage.addEventListener("pointerleave", () => {
  document.getElementById("cLine")?.setAttribute("visibility", "hidden");
  document.getElementById("cDot")?.setAttribute("visibility", "hidden");
  el.chartTooltip.classList.add("hidden");
});

// Event Listeners
el.brandBtn.addEventListener("click", () => {
  state.tab = "markets";
  showMarketsView();
  renderTable();
});

el.tabBannerBackBtn.addEventListener("click", () => {
  state.tab = "markets";
  showMarketsView();
  renderTable();
});

el.tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.tab = btn.dataset.tab;
    el.searchInput.value = "";
    el.clearSearchBtn.classList.add("hidden");
    el.searchDropdown.classList.add("hidden");
    showMarketsView();
    renderTable();
  });
});

el.currencySelect.value = state.currency;
el.currencySelect.addEventListener("change", () => {
  state.currency = el.currencySelect.value;
  localStorage.setItem(STORAGE_KEYS.currency, state.currency);
  state.coins = [];
  fetchMarkets();
});

el.refreshBtn.addEventListener("click", fetchMarkets);
el.retryBtn.addEventListener("click", fetchMarkets);
el.dismissNoticeBtn.addEventListener("click", hideNotice);

// Search events
el.searchInput.addEventListener("input", () => {
  renderSearchDropdown();
  renderTable();
});

el.searchInput.addEventListener("focus", () => {
  if (el.searchInput.value.trim()) renderSearchDropdown();
});

el.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = el.searchInput.value.trim().toLowerCase();
  if (!q) return;
  const exact = state.coins.find(
    (c) => c.symbol.toLowerCase() === q || c.name.toLowerCase() === q
  );
  const first = exact || state.coins.find((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q));
  if (first) {
    openCoinDetail(first.id);
  } else {
    el.searchDropdown.classList.add("hidden");
    renderTable();
  }
});

el.clearSearchBtn.addEventListener("click", () => {
  el.searchInput.value = "";
  el.clearSearchBtn.classList.add("hidden");
  el.searchDropdown.classList.add("hidden");
  renderTable();
  el.searchInput.focus();
});

el.searchDropdown.addEventListener("click", (e) => {
  const item = e.target.closest("[data-jump-id]");
  if (item) openCoinDetail(item.dataset.jumpId);
});

document.addEventListener("click", (e) => {
  if (!el.searchContainer.contains(e.target)) {
    el.searchDropdown.classList.add("hidden");
  }
});

// Quick jump chips & Top Gainer button
el.quickChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const coinId = chip.dataset.jump;
    if (findCoin(coinId)) openCoinDetail(coinId);
  });
});

el.pulseGainerBtn.addEventListener("click", () => {
  if (el.pulseGainerBtn.dataset.coinId) openCoinDetail(el.pulseGainerBtn.dataset.coinId);
});

// Filters & sort
el.filterPills.forEach((pill) => {
  pill.addEventListener("click", () => {
    state.filter = pill.dataset.filter;
    el.filterPills.forEach((p) => p.classList.toggle("active", p === pill));
    renderTable();
  });
});

el.sortSelect.addEventListener("change", () => {
  state.sort = el.sortSelect.value;
  renderTable();
});

el.expandBtn.addEventListener("click", () => {
  state.showAll = !state.showAll;
  renderTable();
});

el.resetBtn.addEventListener("click", () => {
  state.tab = "markets";
  state.filter = "all";
  state.sort = "rank_asc";
  el.searchInput.value = "";
  el.clearSearchBtn.classList.add("hidden");
  el.sortSelect.value = state.sort;
  el.filterPills.forEach((p) => p.classList.toggle("active", p.dataset.filter === "all"));
  applyTabLayout();
  renderTable();
});

// Table row clicks & watchlist star
el.tableBody.addEventListener("click", (e) => {
  const star = e.target.closest("[data-star-id]");
  if (star) {
    e.stopPropagation();
    toggleWatchlist(star.dataset.starId);
    return;
  }
  const row = e.target.closest("[data-coin-id]");
  if (row) openCoinDetail(row.dataset.coinId);
});

// Detail view controls
el.backBtn.addEventListener("click", showMarketsView);
el.detailWatchBtn.addEventListener("click", () => {
  if (state.selectedCoin) toggleWatchlist(state.selectedCoin.id);
});

el.tfBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const days = Number(btn.dataset.days);
    if (days === state.chartDays) return;
    state.chartDays = days;
    el.tfBtns.forEach((b) => b.classList.toggle("active", b === btn));
    if (state.selectedCoin) loadChart(state.selectedCoin.id, days);
  });
});

// Live two-way converter
el.convCoinInput.addEventListener("input", syncConverterFromCoin);
el.convFiatInput.addEventListener("input", syncConverterFromFiat);

// Keyboard shortcut: "/" jumps to search
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    el.searchDropdown.classList.add("hidden");
    return;
  }
  if (
    e.key === "/" &&
    document.activeElement?.tagName !== "INPUT" &&
    document.activeElement?.tagName !== "SELECT"
  ) {
    e.preventDefault();
    if (state.selectedCoin) showMarketsView();
    el.searchInput.focus();
  }
});

// Boot
saveWatchlist();
fetchMarkets();

// Auto-refresh every 60s when tab is active, and on tab return if stale (> 45s)
setInterval(() => {
  if (!document.hidden && !state.isFetching) {
    fetchMarkets();
  }
}, 60000);

document.addEventListener("visibilitychange", () => {
  if (
    !document.hidden &&
    !state.isFetching &&
    state.lastFetchedAt &&
    Date.now() - state.lastFetchedAt > 45000
  ) {
    fetchMarkets();
  }
});
