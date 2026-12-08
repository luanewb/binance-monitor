export interface RestrictedEvent {
  title: string;
  tag: string;
  country: string;
  date: string;
  time: string;
  impact: string;
  forecast: string;
  previous: string;
  is_upcoming: boolean;
  timestamp: number;
  source?: string;
}

interface RawFfItem {
  title?: string;
  country?: string;
  date?: string;
  impact?: string;
  forecast?: string;
  previous?: string;
}

interface RawTvEvent {
  title?: string;
  country?: string;
  currency?: string;
  date?: string;
  importance?: number;
  forecast?: number | string | null;
  previous?: number | string | null;
  unit?: string | null;
}

interface RawTvResponse {
  status?: string;
  result?: RawTvEvent[];
}

interface NormalizedMeta {
  title: string;
  tag: string;
  priority: number;
}

interface GroupedItem {
  title: string;
  tag: string;
  priority: number;
  forecast: string;
  previous: string;
  date: string;
  time: string;
  is_upcoming: boolean;
  timestamp: number;
}

const FF_CALENDAR_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const TV_CALENDAR_BASE = "https://economic-calendar.tradingview.com/events";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatVietnamDateTime(epochMs: number): { date: string; time: string } {
  const vn = new Date(epochMs + VN_OFFSET_MS);
  return {
    date: `${pad2(vn.getUTCDate())}/${pad2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`,
    time: `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}`,
  };
}

/**
 * Filter strictly for FTMO USD Restricted Events and normalize event titles
 * to concise FTMO / ForexFactory style names.
 */
function normalizeFtmoEvent(rawTitle: string): NormalizedMeta | null {
  const t = rawTitle.trim();
  const lower = t.toLowerCase();

  // Exclude non-restricted noise that contains similar words
  if (
    lower.includes("mortgage") ||
    lower.includes("reserve balances") ||
    lower.includes("balance sheet") ||
    lower.includes("cleveland") ||
    lower.includes("ny fed") ||
    lower.includes("adp") ||
    lower.includes("nsa") ||
    lower.includes("seasonally adjusted") ||
    lower.includes("cpi-w") ||
    lower.includes("projection -")
  ) {
    return null;
  }

  // FOMC / Fed Interest Rate
  if (
    lower === "interest rate" ||
    lower.includes("federal funds rate") ||
    lower.includes("fed interest rate decision")
  ) {
    return { title: "Federal Funds Rate", tag: "FOMC", priority: 1 };
  }
  if (lower.includes("fomc statement")) {
    return { title: "FOMC Statement", tag: "FOMC", priority: 2 };
  }
  if (lower.includes("fomc press conference")) {
    return { title: "FOMC Press Conference", tag: "FOMC", priority: 2 };
  }
  if (lower.includes("fomc") && lower.includes("minutes")) {
    return { title: "FOMC Meeting Minutes", tag: "FOMC", priority: 2 };
  }
  if (lower.includes("fomc economic projections")) {
    return { title: "FOMC Economic Projections", tag: "FOMC", priority: 3 };
  }

  // CPI
  if (
    lower.includes("core cpi m/m") ||
    lower.includes("core inflation rate mom")
  ) {
    return { title: "Core CPI m/m", tag: "CPI", priority: 1 };
  }
  if (
    lower === "cpi m/m" ||
    lower.includes("inflation rate mom")
  ) {
    return { title: "CPI m/m", tag: "CPI", priority: 2 };
  }
  if (
    lower === "cpi y/y" ||
    (lower.includes("inflation rate yoy") && !lower.includes("core"))
  ) {
    return { title: "CPI y/y", tag: "CPI", priority: 3 };
  }
  if (
    lower.includes("core cpi y/y") ||
    lower.includes("core inflation rate yoy")
  ) {
    return { title: "Core CPI y/y", tag: "CPI", priority: 4 };
  }

  // NFP & Employment
  if (
    lower.includes("non-farm employment change") ||
    lower.includes("non farm payrolls") ||
    lower.includes("nonfarm payrolls")
  ) {
    return { title: "Non-Farm Payrolls", tag: "NFP", priority: 1 };
  }
  if (lower === "unemployment rate") {
    return { title: "Unemployment Rate", tag: "NFP", priority: 2 };
  }
  if (
    lower.includes("average hourly earnings m/m") ||
    lower.includes("average hourly earnings mom")
  ) {
    return { title: "Average Hourly Earnings m/m", tag: "NFP", priority: 3 };
  }

  // GDP
  if (
    lower.includes("advance gdp") ||
    lower.includes("gdp growth rate qoq") ||
    lower === "gdp q/q"
  ) {
    return { title: "Advance GDP q/q", tag: "GDP", priority: 1 };
  }

  // Core PCE
  if (
    lower.includes("core pce price index m/m") ||
    lower.includes("core pce price index mom")
  ) {
    return { title: "Core PCE m/m", tag: "PCE", priority: 1 };
  }

  // PPI
  if (lower.includes("core ppi m/m") || lower.includes("core ppi mom")) {
    return { title: "Core PPI m/m", tag: "PPI", priority: 1 };
  }
  if (lower === "ppi m/m" || lower === "ppi mom") {
    return { title: "PPI m/m", tag: "PPI", priority: 2 };
  }

  return null;
}

function groupAndSort(
  items: GroupedItem[],
  source: string
): RestrictedEvent[] {
  const grouped = new Map<number, GroupedItem[]>();
  for (const item of items) {
    const existing = grouped.get(item.timestamp);
    if (existing) {
      if (!existing.some((e) => e.title === item.title)) {
        existing.push(item);
      }
    } else {
      grouped.set(item.timestamp, [item]);
    }
  }

  const results: RestrictedEvent[] = [];
  for (const events of grouped.values()) {
    events.sort((a, b) => a.priority - b.priority);
    const mainEv = events[0];
    const otherTitles = events.slice(1).map((ev) => ev.title);
    const combinedTitle =
      otherTitles.length > 0
        ? `${mainEv.title} (${otherTitles.join(", ")})`
        : mainEv.title;

    results.push({
      title: combinedTitle,
      tag: mainEv.tag,
      country: "USD",
      date: mainEv.date,
      time: mainEv.time,
      impact: "High",
      forecast: mainEv.forecast,
      previous: mainEv.previous,
      is_upcoming: mainEv.is_upcoming,
      timestamp: mainEv.timestamp,
      source,
    });
  }

  results.sort((a, b) => a.timestamp - b.timestamp);
  return results;
}

function getCurrentWeekRangeIso(): { from: string; to: string } {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + diffToMonday,
      0,
      0,
      0
    )
  );
  const sunday = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000 - 1000);
  return {
    from: monday.toISOString(),
    to: sunday.toISOString(),
  };
}

function formatTvMetric(
  value: number | string | null | undefined,
  unit: string | null | undefined
): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const suffix = unit ? String(unit).trim() : "";
  return `${value}${suffix}`;
}

async function fetchFromForexFactory(): Promise<RestrictedEvent[]> {
  const resp = await fetch(FF_CALENDAR_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(8_000),
  });

  if (!resp.ok) {
    throw new Error(`ForexFactory returned HTTP ${resp.status}`);
  }

  const rawData = (await resp.json()) as unknown;
  if (!Array.isArray(rawData)) {
    throw new Error("Unexpected ForexFactory calendar format");
  }

  const nowMs = Date.now();
  const items: GroupedItem[] = [];

  for (const raw of rawData as RawFfItem[]) {
    if (raw.country !== "USD" || raw.impact !== "High" || !raw.date) {
      continue;
    }
    const norm = normalizeFtmoEvent(raw.title ?? "");
    if (!norm) {
      continue;
    }
    const epochMs = Date.parse(raw.date);
    if (Number.isNaN(epochMs)) {
      continue;
    }
    const { date, time } = formatVietnamDateTime(epochMs);
    items.push({
      title: norm.title,
      tag: norm.tag,
      priority: norm.priority,
      forecast: (raw.forecast ?? "").trim(),
      previous: (raw.previous ?? "").trim(),
      date,
      time,
      is_upcoming: epochMs > nowMs,
      timestamp: Math.floor(epochMs / 1000),
    });
  }

  return groupAndSort(items, "ForexFactory");
}

async function fetchFromTradingView(): Promise<RestrictedEvent[]> {
  const { from, to } = getCurrentWeekRangeIso();
  const url = `${TV_CALENDAR_BASE}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&countries=US`;

  const resp = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json",
      Origin: "https://www.tradingview.com",
      Referer: "https://www.tradingview.com/",
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!resp.ok) {
    throw new Error(`TradingView calendar returned HTTP ${resp.status}`);
  }

  const payload = (await resp.json()) as RawTvResponse;
  const rows = payload.result ?? [];
  const nowMs = Date.now();
  const items: GroupedItem[] = [];

  for (const raw of rows) {
    if (raw.importance !== 1 || !raw.date) {
      continue;
    }
    if (raw.country && raw.country !== "US") {
      continue;
    }
    const norm = normalizeFtmoEvent(raw.title ?? "");
    if (!norm) {
      continue;
    }
    const epochMs = Date.parse(raw.date);
    if (Number.isNaN(epochMs)) {
      continue;
    }
    const { date, time } = formatVietnamDateTime(epochMs);
    items.push({
      title: norm.title,
      tag: norm.tag,
      priority: norm.priority,
      forecast: formatTvMetric(raw.forecast, raw.unit),
      previous: formatTvMetric(raw.previous, raw.unit),
      date,
      time,
      is_upcoming: epochMs > nowMs,
      timestamp: Math.floor(epochMs / 1000),
    });
  }

  return groupAndSort(items, "TradingView");
}

export async function fetchRestrictedEvents(): Promise<RestrictedEvent[]> {
  const errors: string[] = [];

  try {
    return await fetchFromForexFactory();
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  try {
    return await fetchFromTradingView();
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  throw new Error(`All calendar sources failed: ${errors.join("; ")}`);
}
