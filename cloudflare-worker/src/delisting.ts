export interface DelistingItem {
  coins: string[];
  coins_str: string;
  delist_time: string;
  code: string;
  title: string;
  releaseDate: number | null;
  url: string;
}

interface BinanceArticle {
  code?: string;
  title?: string;
  releaseDate?: number;
}

interface BinanceCmsResponse {
  code?: string;
  data?: {
    catalogs?: Array<{
      articles?: BinanceArticle[];
    }>;
  };
}

const DELIST_URL =
  "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&catalogId=161&pageNo=1&pageSize=20";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DELIST_TITLE_REGEX = /Binance Will Delist (.*?) on (\d{4}-\d{2}-\d{2})/i;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatVietnamDelistTime(epochMs: number): string {
  const vn = new Date(epochMs + VN_OFFSET_MS);
  const hours = pad2(vn.getUTCHours());
  const minutes = pad2(vn.getUTCMinutes());
  const day = pad2(vn.getUTCDate());
  const month = pad2(vn.getUTCMonth() + 1);
  const year = vn.getUTCFullYear();
  return `${hours}:${minutes} ${day}/${month}/${year}`;
}

export async function fetchDelistings(): Promise<DelistingItem[]> {
  const resp = await fetch(DELIST_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(12_000),
  });

  if (!resp.ok) {
    throw new Error(`Binance delisting API returned HTTP ${resp.status}`);
  }

  const payload = (await resp.json()) as BinanceCmsResponse;
  if (payload.code !== "000000") {
    throw new Error(
      `Binance delisting API returned error code: ${payload.code ?? "unknown"}`
    );
  }

  const articles = payload.data?.catalogs?.[0]?.articles ?? [];
  const nowMs = Date.now();
  const parsed: DelistingItem[] = [];

  for (const art of articles) {
    const title = art.title ?? "";
    const match = DELIST_TITLE_REGEX.exec(title);
    if (!match) {
      continue;
    }

    const coinsStr = match[1];
    const dateStr = match[2];
    const [yearStr, monthStr, dayStr] = dateStr.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    if (!year || !month || !day) {
      continue;
    }

    // Binance Spot delistings occur at 03:00 UTC
    const delistTimeUtcMs = Date.UTC(year, month - 1, day, 3, 0, 0);
    if (delistTimeUtcMs <= nowMs) {
      continue;
    }

    const coins = coinsStr
      .split(/,|\band\b/i)
      .map((c) => c.trim().toUpperCase())
      .filter((c) => c.length > 0);

    const code = art.code ?? "";
    parsed.push({
      coins,
      coins_str: coins.join(", "),
      delist_time: formatVietnamDelistTime(delistTimeUtcMs),
      code,
      title,
      releaseDate: art.releaseDate ?? null,
      url: `https://www.binance.com/en/support/announcement/${code}`,
    });
  }

  return parsed;
}
