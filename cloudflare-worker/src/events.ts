export interface RestrictedEvent {
  title: string;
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

interface GroupedItem {
  title: string;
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

function pickPrimaryEvent(events: GroupedItem[]): GroupedItem {
  return (
    events.find(
      (ev) =>
        ev.title.includes("Non-Farm") || ev.title.includes("Employment Change")
    ) ??
    events.find(
      (ev) => ev.title.includes("CPI") || ev.title.includes("Inflation Rate")
    ) ??
    events.find(
      (ev) =>
        ev.title.includes("FOMC") ||
        ev.title.includes("Federal Funds Rate") ||
        ev.title.includes("Interest Rate")
    ) ??
    events.find((ev) => ev.title.includes("GDP")) ??
    events[0]
  );
}

function groupAndSort(
  items: GroupedItem[],
  source: string
): RestrictedEvent[] {
  const grouped = new Map<number, GroupedItem[]>();
  for (const item of items) {
    const existing = grouped.get(item.timestamp);
    if (existing) {
      existing.push(item);
    } else {
      grouped.set(item.timestamp, [item]);
    }
  }

  const results: RestrictedEvent[] = [];
  for (const events of grouped.values()) {
    if (events.length === 1) {
      const ev = events[0];
      results.push({
        title: ev.title,
        country: "USD",
        date: ev.date,
        time: ev.time,
        impact: "High",
        forecast: ev.forecast,
        previous: ev.previous,
        is_upcoming: ev.is_upcoming,
        timestamp: ev.timestamp,
        source,
      });
    } else {
      const mainEv = pickPrimaryEvent(events);
      const otherTitles = events
        .filter((ev) => ev !== mainEv)
        .map((ev) => ev.title);
      results.push({
        title: `${mainEv.title} (${otherTitles.join(", ")})`,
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
  }

  results.sort((a, b) => a.timestamp - b.timestamp);
  return results;
}

function getCurrentWeekRangeIso(): { from: string; to: string } {
  const now = new Date();
  const day = now.getUTCDay(); // 0=Sun, 1=Mon, ...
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
    const epochMs = Date.parse(raw.date);
    if (Number.isNaN(epochMs)) {
      continue;
    }
    const { date, time } = formatVietnamDateTime(epochMs);
    items.push({
      title: (raw.title ?? "").trim(),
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
    const epochMs = Date.parse(raw.date);
    if (Number.isNaN(epochMs)) {
      continue;
    }
    const { date, time } = formatVietnamDateTime(epochMs);
    items.push({
      title: (raw.title ?? "").trim(),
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
