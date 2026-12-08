export type WatchlistId =
  | "All_coin_Binance"
  | "All_coin_Binance_No_Monitoring"
  | "1m_vol_watchlist"
  | "Bid_Ask_Spread_Binance"
  | "USA_coin_Binance";

export interface WatchlistMeta {
  id: WatchlistId;
  title: string;
  filename: string;
  description: string;
}

export interface WatchlistResult {
  id: WatchlistId;
  title: string;
  filename: string;
  count: number;
  updated_at: string;
  source: string;
  stats: Record<string, number | string>;
  content: string;
  summary_log: string;
}

interface ExchangeSymbol {
  symbol?: string;
  status?: string;
  baseAsset?: string;
  quoteAsset?: string;
}

interface ExchangeInfoResponse {
  symbols?: ExchangeSymbol[];
}

interface Ticker24h {
  symbol?: string;
  quoteVolume?: string;
}

interface BookTicker {
  symbol?: string;
  bidPrice?: string;
  askPrice?: string;
}

interface BinanceProduct {
  s?: string;
  st?: string;
  b?: string;
  q?: string;
  qv?: string | number;
  tags?: string[] | null;
}

interface BinanceProductsResponse {
  success?: boolean;
  data?: BinanceProduct[];
}

const BINANCE_PRODUCTS_URL =
  "https://www.binance.com/bapi/asset/v2/public/asset-service/product/get-products?includeEtf=true";

const BINANCE_SPOT_BASE_URLS = [
  "https://data-api.binance.vision",
  "https://api.binance.com",
  "https://api1.binance.com",
  "https://api2.binance.com",
  "https://api3.binance.com",
  "https://api4.binance.com",
];

const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const LEVERAGED_KEYWORDS = ["UPUSDT", "DOWNUSDT", "BULLUSDT", "BEARUSDT"];
const MIN_VOL_1M = 1_000_000;
const MIN_SPREAD_PCT = 0.5;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export const WATCHLIST_CATALOG: WatchlistMeta[] = [
  {
    id: "All_coin_Binance",
    title: "All Spot USDT (Binance)",
    filename: "All_coin_binance.txt",
    description:
      "Toàn bộ các cặp giao dịch Spot USDT đang hoạt động (TRADING) trên Binance, đã loại bỏ token đòn bẩy (UP/DOWN/BULL/BEAR).",
  },
  {
    id: "All_coin_Binance_No_Monitoring",
    title: "All Spot USDT (Bỏ nhãn Monitoring)",
    filename: "All_coin_binance_no_monitoring.txt",
    description:
      "Các cặp Spot USDT đang hoạt động trên Binance, tự động loại bỏ các coin đang bị gắn thẻ cảnh báo Monitoring.",
  },
  {
    id: "1m_vol_watchlist",
    title: "Spot Vol 24h ≥ $1,000,000",
    filename: "1m_vol_watchlist.txt",
    description:
      "Các cặp Spot USDT đang hoạt động có khối lượng giao dịch 24 giờ từ 1.000.000 USDT trở lên.",
  },
  {
    id: "Bid_Ask_Spread_Binance",
    title: "Spot Bid/Ask Spread ≥ 0.5% (Vol ≥ $1M)",
    filename: "Bid_Ask_Spread_Binance.txt",
    description:
      "Các cặp Spot USDT có chênh lệch giá Ask/Bid từ 0.5% trở lên và thanh khoản 24h đạt ít nhất 1.000.000 USDT.",
  },
  {
    id: "USA_coin_Binance",
    title: "USA Coins Spot (Binance)",
    filename: "USA_coin_binance.txt",
    description:
      "Danh sách các dự án crypto gốc Mỹ (US-founded / US core teams) đang giao dịch cặp Spot USDT trên Binance.",
  },
];

interface UsaCoinMeta {
  name: string;
  sector: string;
}

const USA_COINS_REGISTRY: Record<string, UsaCoinMeta> = {
  BTC: { name: "Bitcoin", sector: "Store of Value / Currency" },
  SOL: { name: "Solana", sector: "Layer 1" },
  XRP: { name: "XRP / Ripple", sector: "Payments" },
  ADA: { name: "Cardano", sector: "Layer 1" },
  AVAX: { name: "Avalanche", sector: "Layer 1" },
  LINK: { name: "Chainlink", sector: "Oracle / Infra" },
  SUI: { name: "Sui Network", sector: "Layer 1" },
  APT: { name: "Aptos", sector: "Layer 1" },
  ARB: { name: "Arbitrum", sector: "Layer 2" },
  OP: { name: "Optimism", sector: "Layer 2" },
  NEAR: { name: "NEAR Protocol", sector: "Layer 1" },
  SEI: { name: "Sei Network", sector: "Layer 1" },
  HBAR: { name: "Hedera", sector: "Enterprise L1" },
  LTC: { name: "Litecoin", sector: "Payments" },
  XLM: { name: "Stellar", sector: "Payments" },
  ALGO: { name: "Algorand", sector: "Layer 1" },
  STX: { name: "Stacks", sector: "Bitcoin L2" },
  EIGEN: { name: "EigenLayer", sector: "Restaking" },
  FIL: { name: "Filecoin", sector: "DePIN / Storage" },
  UNI: { name: "Uniswap", sector: "DeFi DEX" },
  ONDO: { name: "Ondo Finance", sector: "RWA" },
  RENDER: { name: "Render", sector: "AI / DePIN GPU" },
  DOGE: { name: "Dogecoin", sector: "Meme" },
  AERO: { name: "Aerodrome Finance", sector: "DeFi DEX" },
  TIA: { name: "Celestia", sector: "Modular DA" },
  TAO: { name: "Bittensor", sector: "AI" },
  WLD: { name: "Worldcoin", sector: "Identity / AI" },
  ARKM: { name: "Arkham", sector: "Analytics / AI" },
  GRT: { name: "The Graph", sector: "Data Indexing" },
  COMP: { name: "Compound", sector: "DeFi Lending" },
  SKY: { name: "Sky (MakerDAO)", sector: "DeFi Stablecoin" },
  KAVA: { name: "Kava", sector: "Layer 1 / DeFi" },
  BLUR: { name: "Blur", sector: "NFT Marketplace" },
  PYTH: { name: "Pyth Network", sector: "Oracle" },
  JTO: { name: "Jito", sector: "Solana MEV / Liquid Staking" },
  ENS: { name: "Ethereum Name Service", sector: "Identity" },
  ICP: { name: "Internet Computer", sector: "Compute L1" },
  INJ: { name: "Injective", sector: "DeFi L1" },
  DYDX: { name: "dYdX", sector: "DeFi Perps" },
  FLOW: { name: "Flow", sector: "Gaming / L1" },
  ZEC: { name: "Zcash", sector: "Privacy" },
  BAT: { name: "Basic Attention Token", sector: "Web3 Browser" },
  AMP: { name: "Amp / Flexa", sector: "Payments" },
  APE: { name: "ApeCoin", sector: "Gaming / NFT" },
  AXL: { name: "Axelar", sector: "Interoperability" },
  GALA: { name: "Gala Games", sector: "Gaming" },
  STORJ: { name: "Storj", sector: "DePIN / Storage" },
  AUDIO: { name: "Audius", sector: "Music / Streaming" },
  LPT: { name: "Livepeer", sector: "Video / DePIN" },
  NMR: { name: "Numerai", sector: "AI / Hedge Fund" },
  UMA: { name: "UMA", sector: "DeFi Oracles" },
  RSR: { name: "Reserve Rights", sector: "DeFi Stablecoin" },
  CELO: { name: "Celo", sector: "Layer 1 / Mobile" },
  MINA: { name: "Mina Protocol", sector: "zk-SNARK L1" },
  ROSE: { name: "Oasis Network", sector: "Privacy L1" },
  SKL: { name: "SKALE", sector: "Modular L1" },
  CYBER: { name: "CyberConnect", sector: "SocialFi" },
  TNSR: { name: "Tensor", sector: "NFT Marketplace" },
  OGN: { name: "Origin Protocol", sector: "DeFi / Yield" },
  DCR: { name: "Decred", sector: "PoW/PoS Hybrid" },
  RVN: { name: "Ravencoin", sector: "Asset Issuance" },
  CVC: { name: "Civic", sector: "Identity" },
  WLFI: { name: "World Liberty Financial", sector: "DeFi / Political" },
  TRUMP: { name: "Official Trump", sector: "Meme / Political" },
  USDC: { name: "USD Coin", sector: "Regulated Stablecoin" },
  USDP: { name: "Pax Dollar", sector: "Regulated Stablecoin" },
  RLUSD: { name: "Ripple USD", sector: "Regulated Stablecoin" },
};

function isLeveraged(symbol: string): boolean {
  return LEVERAGED_KEYWORDS.some((kw) => symbol.includes(kw));
}

function formatVnTimestamp(epochMs: number): string {
  const vn = new Date(epochMs + VN_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())}:${pad(vn.getUTCSeconds())} ${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} GMT+7`;
}

async function fetchBinanceProducts(): Promise<BinanceProduct[]> {
  const resp = await fetch(BINANCE_PRODUCTS_URL, {
    headers: {
      "User-Agent": CHROME_UA,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!resp.ok) {
    throw new Error(`Binance products API returned HTTP ${resp.status}`);
  }

  const payload = (await resp.json()) as BinanceProductsResponse;
  if (payload.success !== true || !Array.isArray(payload.data)) {
    throw new Error("Unexpected Binance products response format");
  }

  return payload.data;
}

async function fetchBinanceSpotJson<T>(
  path: string
): Promise<{ data: T; baseUrl: string }> {
  const errors: string[] = [];

  for (const baseUrl of BINANCE_SPOT_BASE_URLS) {
    try {
      const resp = await fetch(`${baseUrl}${path}`, {
        headers: {
          "User-Agent": CHROME_UA,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(12_000),
      });

      if (resp.ok) {
        const data = (await resp.json()) as T;
        return { data, baseUrl };
      }
      errors.push(`${baseUrl} -> HTTP ${resp.status}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${baseUrl} -> ${msg}`);
    }
  }

  throw new Error(`Binance Spot API failed on all endpoints: ${errors.join("; ")}`);
}

export function isValidWatchlistId(id: string): id is WatchlistId {
  return WATCHLIST_CATALOG.some((item) => item.id === id);
}

export function getWatchlistMeta(id: WatchlistId): WatchlistMeta {
  const found = WATCHLIST_CATALOG.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown watchlist id: ${id}`);
  }
  return found;
}

export async function generateWatchlist(id: WatchlistId): Promise<WatchlistResult> {
  const meta = getWatchlistMeta(id);
  const nowStr = formatVnTimestamp(Date.now());

  // 1. All Spot USDT (uses Binance BAPI get-products - works reliably on Cloudflare Edge)
  if (id === "All_coin_Binance") {
    const products = await fetchBinanceProducts();
    const watchlist: string[] = [];
    let leveragedExcluded = 0;
    let inactiveUsdt = 0;
    let otherPairs = 0;

    for (const p of products) {
      const symbol = p.s ?? "";
      const status = p.st ?? "";
      const quote = p.q ?? "";
      if (quote !== "USDT" && !symbol.endsWith("USDT")) {
        otherPairs++;
        continue;
      }
      if (status !== "TRADING") {
        inactiveUsdt++;
        continue;
      }
      if (isLeveraged(symbol)) {
        leveragedExcluded++;
        continue;
      }
      watchlist.push(`BINANCE:${symbol}`);
    }

    watchlist.sort();
    const lines = [
      `=== ${meta.title} ===`,
      `Nguồn API: binance.com/bapi/get-products`,
      `Cập nhật: ${nowStr}`,
      `Tổng sản phẩm Spot Binance: ${products.length}`,
      `Cặp Spot USDT đang TRADING xuất ra: ${watchlist.length}`,
      `Đã bỏ leveraged tokens: ${leveragedExcluded}`,
      `Đã bỏ USDT ngừng giao dịch: ${inactiveUsdt}`,
      `Đã bỏ cặp khác (non-USDT): ${otherPairs}`,
    ];

    return {
      id,
      title: meta.title,
      filename: meta.filename,
      count: watchlist.length,
      updated_at: nowStr,
      source: "https://www.binance.com/bapi",
      stats: {
        total_symbols: products.length,
        active_usdt_pairs: watchlist.length,
        leveraged_excluded: leveragedExcluded,
        inactive_usdt: inactiveUsdt,
        other_pairs: otherPairs,
      },
      content: watchlist.join("\n"),
      summary_log: lines.join("\n"),
    };
  }

  // 2. All Spot USDT without Monitoring tag (single BAPI call!)
  if (id === "All_coin_Binance_No_Monitoring") {
    const products = await fetchBinanceProducts();
    const watchlist: string[] = [];
    const monitoringExcluded: string[] = [];
    let leveragedExcluded = 0;
    let inactiveUsdt = 0;
    let otherPairs = 0;

    for (const p of products) {
      const symbol = p.s ?? "";
      const status = p.st ?? "";
      const quote = p.q ?? "";
      if (quote !== "USDT" && !symbol.endsWith("USDT")) {
        otherPairs++;
        continue;
      }
      if (status !== "TRADING") {
        inactiveUsdt++;
        continue;
      }
      if (isLeveraged(symbol)) {
        leveragedExcluded++;
        continue;
      }

      const tags = new Set(
        (p.tags ?? []).map((t) => String(t).trim().toLowerCase())
      );
      if (tags.has("monitoring")) {
        monitoringExcluded.push(symbol);
        continue;
      }

      watchlist.push(`BINANCE:${symbol}`);
    }

    watchlist.sort();
    monitoringExcluded.sort();

    const lines = [
      `=== ${meta.title} ===`,
      `Nguồn API: binance.com/bapi/get-products`,
      `Cập nhật: ${nowStr}`,
      `Tổng sản phẩm Spot Binance: ${products.length}`,
      `Cặp Spot USDT xuất ra (không có Monitoring): ${watchlist.length}`,
      `Đã loại bỏ coin gắn nhãn Monitoring: ${monitoringExcluded.length}`,
      `Đã bỏ leveraged tokens: ${leveragedExcluded}`,
      `Đã bỏ USDT ngừng giao dịch: ${inactiveUsdt}`,
    ];

    if (monitoringExcluded.length > 0) {
      lines.push("", "--- Danh sách coin bị loại do nhãn Monitoring ---");
      for (const sym of monitoringExcluded) {
        lines.push(`BINANCE:${sym}`);
      }
    }

    return {
      id,
      title: meta.title,
      filename: meta.filename,
      count: watchlist.length,
      updated_at: nowStr,
      source: "https://www.binance.com/bapi",
      stats: {
        total_symbols: products.length,
        active_usdt_pairs: watchlist.length,
        monitoring_excluded: monitoringExcluded.length,
        leveraged_excluded: leveragedExcluded,
        inactive_usdt: inactiveUsdt,
        other_pairs: otherPairs,
      },
      content: watchlist.join("\n"),
      summary_log: lines.join("\n"),
    };
  }

  // 3. Spot Vol 24h >= $1,000,000 (uses qv field in BAPI get-products!)
  if (id === "1m_vol_watchlist") {
    const products = await fetchBinanceProducts();
    const watchlist: string[] = [];
    let skippedLeveraged = 0;
    let skippedInactive = 0;
    let lowVolume = 0;
    let otherPairs = 0;

    for (const p of products) {
      const symbol = p.s ?? "";
      const status = p.st ?? "";
      const quote = p.q ?? "";
      if (quote !== "USDT" && !symbol.endsWith("USDT")) {
        otherPairs++;
        continue;
      }
      if (isLeveraged(symbol)) {
        skippedLeveraged++;
        continue;
      }
      if (status !== "TRADING") {
        skippedInactive++;
        continue;
      }

      const quoteVolume = Number(p.qv ?? 0);
      if (!Number.isFinite(quoteVolume)) {
        continue;
      }

      if (quoteVolume >= MIN_VOL_1M) {
        watchlist.push(`BINANCE:${symbol}`);
      } else {
        lowVolume++;
      }
    }

    watchlist.sort();
    const lines = [
      `=== ${meta.title} ===`,
      `Nguồn API: binance.com/bapi/get-products`,
      `Cập nhật: ${nowStr}`,
      `Ngưỡng Volume 24h: >= $1,000,000 USDT`,
      `Số cặp Spot USDT đạt ngưỡng: ${watchlist.length}`,
      `Loại do Volume thấp (< $1M): ${lowVolume}`,
      `Loại do leveraged token: ${skippedLeveraged}`,
      `Loại do ngừng giao dịch: ${skippedInactive}`,
    ];

    return {
      id,
      title: meta.title,
      filename: meta.filename,
      count: watchlist.length,
      updated_at: nowStr,
      source: "https://www.binance.com/bapi",
      stats: {
        matched_pairs: watchlist.length,
        low_volume: lowVolume,
        skipped_leveraged: skippedLeveraged,
        skipped_inactive: skippedInactive,
        other_pairs: otherPairs,
      },
      content: watchlist.join("\n"),
      summary_log: lines.join("\n"),
    };
  }

  // 4. Bid/Ask Spread >= 0.5% & Vol >= $1M
  if (id === "Bid_Ask_Spread_Binance") {
    const [products, { data: bookTickers, baseUrl }] = await Promise.all([
      fetchBinanceProducts(),
      fetchBinanceSpotJson<BookTicker[]>("/api/v3/ticker/bookTicker"),
    ]);

    const activeVolumes = new Map<string, number>();
    for (const p of products) {
      const symbol = p.s ?? "";
      const status = p.st ?? "";
      const quote = p.q ?? "";
      if (
        (quote === "USDT" || symbol.endsWith("USDT")) &&
        status === "TRADING" &&
        !isLeveraged(symbol)
      ) {
        const qv = Number(p.qv ?? 0);
        if (Number.isFinite(qv)) {
          activeVolumes.set(symbol, qv);
        }
      }
    }

    interface SpreadItem {
      symbol: string;
      bid: number;
      ask: number;
      spreadPct: number;
      quoteVolume: number;
    }

    const results: SpreadItem[] = [];
    let checked = 0;
    let lowVolume = 0;
    let belowThreshold = 0;

    for (const bt of bookTickers) {
      const symbol = bt.symbol ?? "";
      const quoteVolume = activeVolumes.get(symbol);
      if (quoteVolume === undefined) continue;

      checked++;
      if (quoteVolume < MIN_VOL_1M) {
        lowVolume++;
        continue;
      }

      const bid = Number(bt.bidPrice ?? 0);
      const ask = Number(bt.askPrice ?? 0);
      if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask < bid) {
        continue;
      }

      const spreadPct = ((ask - bid) / bid) * 100;
      if (spreadPct >= MIN_SPREAD_PCT) {
        results.push({ symbol, bid, ask, spreadPct, quoteVolume });
      } else {
        belowThreshold++;
      }
    }

    results.sort((a, b) => b.spreadPct - a.spreadPct || a.symbol.localeCompare(b.symbol));
    const watchlist = results.map((item) => `BINANCE:${item.symbol}`);

    const lines = [
      `=== ${meta.title} ===`,
      `Nguồn API: ${baseUrl}`,
      `Cập nhật: ${nowStr}`,
      `Điều kiện: Spread >= ${MIN_SPREAD_PCT.toFixed(2)}% & Vol 24h >= $1,000,000 USDT`,
      `Đã kiểm tra: ${checked} cặp Spot USDT`,
      `Số cặp đạt điều kiện: ${results.length}`,
      `Dưới ngưỡng volume: ${lowVolume}`,
      `Dưới ngưỡng spread: ${belowThreshold}`,
    ];

    if (results.length > 0) {
      lines.push("", "--- Top cặp có Spread cao nhất ---");
      for (const item of results.slice(0, 20)) {
        lines.push(
          `BINANCE:${item.symbol} | spread=${item.spreadPct.toFixed(3)}% | bid=${item.bid} ask=${item.ask} | vol24h=$${Math.round(item.quoteVolume).toLocaleString("en-US")}`
        );
      }
    }

    return {
      id,
      title: meta.title,
      filename: meta.filename,
      count: watchlist.length,
      updated_at: nowStr,
      source: baseUrl,
      stats: {
        checked_pairs: checked,
        matched_pairs: results.length,
        low_volume: lowVolume,
        below_threshold: belowThreshold,
      },
      content: watchlist.join("\n"),
      summary_log: lines.join("\n"),
    };
  }

  // 5. USA Coins Spot
  const products = await fetchBinanceProducts();
  const activeSpotByBase = new Map<string, string>();
  for (const p of products) {
    const symbol = p.s ?? "";
    const status = p.st ?? "";
    const baseAsset = p.b ?? "";
    const quoteAsset = p.q ?? "";
    if (quoteAsset !== "USDT" || status !== "TRADING" || isLeveraged(symbol)) {
      continue;
    }
    activeSpotByBase.set(baseAsset, symbol);
  }

  const watchlist: string[] = [];
  const matchedDetails: Array<{ pair: string; meta: UsaCoinMeta }> = [];
  let missingCount = 0;

  for (const [baseTicker, coinMeta] of Object.entries(USA_COINS_REGISTRY)) {
    const spotSymbol = activeSpotByBase.get(baseTicker);
    if (spotSymbol) {
      watchlist.push(`BINANCE:${spotSymbol}`);
      matchedDetails.push({ pair: spotSymbol, meta: coinMeta });
    } else {
      missingCount++;
    }
  }

  watchlist.sort();
  matchedDetails.sort((a, b) => a.pair.localeCompare(b.pair));

  const lines = [
    `=== ${meta.title} ===`,
    `Nguồn API: binance.com/bapi/get-products`,
    `Cập nhật: ${nowStr}`,
    `Tổng dự án gốc Mỹ trong danh sách theo dõi: ${Object.keys(USA_COINS_REGISTRY).length}`,
    `Đang giao dịch Spot USDT trên Binance: ${watchlist.length}`,
    `Không có / ngừng giao dịch Spot USDT: ${missingCount}`,
    "",
    "--- Danh sách coin gốc Mỹ khớp trên Binance Spot ---",
    ...matchedDetails.map(
      (m) => `• ${m.pair.padEnd(12)} | ${m.meta.name} (${m.meta.sector})`
    ),
  ];

  return {
    id,
    title: meta.title,
    filename: meta.filename,
    count: watchlist.length,
    updated_at: nowStr,
    source: "https://www.binance.com/bapi",
    stats: {
      registry_total: Object.keys(USA_COINS_REGISTRY).length,
      matched_pairs: watchlist.length,
      missing_pairs: missingCount,
    },
    content: watchlist.join("\n"),
    summary_log: lines.join("\n"),
  };
}
