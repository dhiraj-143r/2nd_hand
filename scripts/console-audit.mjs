/**
 * Dev-only audit: loads key pages in headless Chrome and prints every
 * console warning/error + failed request, so we can see exactly what the
 * Next.js dev-overlay "N Issues" badge is counting.
 *
 * Usage: node scripts/console-audit.mjs [baseUrl]
 */
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const PAGES = [
  "/",
  "/browse",
  "/browse?category=BOOKS&maxPrice=500",
  "/login",
  "/signup",
];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
});

const issues = [];
const page = await browser.newPage();
page.on("console", (msg) => {
  const type = msg.type();
  if (type === "warning" || type === "error") {
    issues.push({ page: page.url(), type, text: msg.text().slice(0, 300) });
  }
});
page.on("pageerror", (err) => {
  issues.push({ page: page.url(), type: "pageerror", text: String(err).slice(0, 300) });
});
page.on("requestfailed", (req) => {
  issues.push({
    page: page.url(),
    type: "requestfailed",
    text: `${req.url().slice(0, 120)} — ${req.failure()?.errorText}`,
  });
});

// Also audit an item detail page (first link found on /browse)
await page.goto(`${BASE}/browse`, { waitUntil: "networkidle2", timeout: 30000 });
const itemHref = await page.$$eval('a[href^="/items/"]', (as) => as[0]?.getAttribute("href"));
if (itemHref) PAGES.push(itemHref);

for (const path of PAGES) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2", timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1200));
}

await browser.close();

if (issues.length === 0) {
  console.log("NO CONSOLE ISSUES FOUND");
} else {
  const seen = new Set();
  for (const i of issues) {
    const key = `${i.type}|${i.text.slice(0, 120)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`\n[${i.type}] on ${i.page}\n  ${i.text}`);
  }
  console.log(`\nTotal: ${issues.length} (${seen.size} unique)`);
}
