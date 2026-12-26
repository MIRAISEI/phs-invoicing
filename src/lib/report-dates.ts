export type DatePreset =
  | "today"
  | "this_week"
  | "this_month"
  | "this_quarter"
  | "this_year"
  | "yesterday"
  | "previous_week"
  | "previous_month"
  | "previous_quarter"
  | "previous_year"
  | "custom";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Returns { from, to } YYYY-MM-DD strings in Sri Lanka time (UTC+5:30).
 * Financial year runs April 1 to March 31.
 */
export function resolveDatePreset(
  preset: DatePreset,
  now = new Date()
): { from: string; to: string } {
  // Shift to Sri Lanka time (UTC+5:30)
  const lkOffsetMs = 5.5 * 60 * 60 * 1000;
  const lkNow = new Date(now.getTime() + lkOffsetMs);
  const y = lkNow.getUTCFullYear();
  const m = lkNow.getUTCMonth(); // 0-indexed
  const d = lkNow.getUTCDate();
  const day = lkNow.getUTCDay(); // 0=Sun

  switch (preset) {
    case "today": {
      const s = toIsoDate(new Date(Date.UTC(y, m, d)));
      return { from: s, to: s };
    }
    case "yesterday": {
      const s = toIsoDate(new Date(Date.UTC(y, m, d - 1)));
      return { from: s, to: s };
    }
    case "this_week": {
      const mondayOffset = day === 0 ? -6 : 1 - day;
      return {
        from: toIsoDate(new Date(Date.UTC(y, m, d + mondayOffset))),
        to: toIsoDate(new Date(Date.UTC(y, m, d + mondayOffset + 6))),
      };
    }
    case "previous_week": {
      const mondayOffset = (day === 0 ? -6 : 1 - day) - 7;
      return {
        from: toIsoDate(new Date(Date.UTC(y, m, d + mondayOffset))),
        to: toIsoDate(new Date(Date.UTC(y, m, d + mondayOffset + 6))),
      };
    }
    case "this_month": {
      return {
        from: toIsoDate(new Date(Date.UTC(y, m, 1))),
        to: toIsoDate(new Date(Date.UTC(y, m + 1, 0))),
      };
    }
    case "previous_month": {
      return {
        from: toIsoDate(new Date(Date.UTC(y, m - 1, 1))),
        to: toIsoDate(new Date(Date.UTC(y, m, 0))),
      };
    }
    case "this_quarter": {
      const qStart = Math.floor(m / 3) * 3;
      return {
        from: toIsoDate(new Date(Date.UTC(y, qStart, 1))),
        to: toIsoDate(new Date(Date.UTC(y, qStart + 3, 0))),
      };
    }
    case "previous_quarter": {
      const qStart = Math.floor(m / 3) * 3 - 3;
      return {
        from: toIsoDate(new Date(Date.UTC(y, qStart, 1))),
        to: toIsoDate(new Date(Date.UTC(y, qStart + 3, 0))),
      };
    }
    case "this_year": {
      // April-March financial year
      const fyStartYear = m >= 3 ? y : y - 1;
      return {
        from: `${fyStartYear}-04-01`,
        to: `${fyStartYear + 1}-03-31`,
      };
    }
    case "previous_year": {
      const fyStartYear = (m >= 3 ? y : y - 1) - 1;
      return {
        from: `${fyStartYear}-04-01`,
        to: `${fyStartYear + 1}-03-31`,
      };
    }
    default: {
      return {
        from: toIsoDate(new Date(Date.UTC(y, m, 1))),
        to: toIsoDate(new Date(Date.UTC(y, m + 1, 0))),
      };
    }
  }
}
