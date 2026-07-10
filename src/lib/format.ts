/**
 * Formatting helpers for CampusKart.
 * Prices are stored in paise (1 rupee = 100 paise).
 */

const wholeRupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const fractionalRupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a price in paise as Indian rupees with Indian digit grouping.
 * Whole amounts drop the decimals: 120000 -> "₹1,200", 123450 -> "₹1,234.50".
 */
export function formatPrice(paise: number): string {
  const rupees = paise / 100;
  const formatter = Number.isInteger(rupees)
    ? wholeRupeeFormatter
    : fractionalRupeeFormatter;
  return formatter.format(rupees);
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/**
 * Compact relative time: "just now", "5m ago", "2h ago", "3d ago",
 * "2w ago", "4mo ago", "1y ago".
 */
export function timeAgo(date: Date | string | number): string {
  const then = date instanceof Date ? date.getTime() : new Date(date).getTime();
  const elapsed = Date.now() - then;

  if (Number.isNaN(then)) return "";
  if (elapsed < MINUTE) return "just now";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`;
  if (elapsed < WEEK) return `${Math.floor(elapsed / DAY)}d ago`;
  if (elapsed < MONTH) return `${Math.floor(elapsed / WEEK)}w ago`;
  if (elapsed < YEAR) return `${Math.floor(elapsed / MONTH)}mo ago`;
  return `${Math.floor(elapsed / YEAR)}y ago`;
}
