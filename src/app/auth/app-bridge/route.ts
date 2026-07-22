/**
 * GET /auth/app-bridge — Bridge page for native app OAuth handoff.
 *
 * Returns raw HTML that immediately tries to open the app via farzii://
 * custom scheme. This runs INSIDE the Chrome Custom Tab (NOT the WebView).
 *
 * Uses a route handler (not a page) so we can return a raw HTML Response
 * without React hydration overhead — the JS redirect fires instantly.
 */
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const accessToken = url.searchParams.get("accessToken") || "";
  const refreshToken = url.searchParams.get("refreshToken") || "";
  const next = url.searchParams.get("next") || "/";

  // Build the farzii:// URL
  const customSchemeUrl = `farzii://login?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&next=${encodeURIComponent(next)}`;

  // Fallback: direct cookie setting via navigation (runs in Custom Tab)
  const cookieFallbackUrl = `/api/auth/app-login?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&next=${encodeURIComponent(next)}`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Logging you in...</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #09090b;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      text-align: center;
    }
    .container { padding: 2rem; }
    .spinner {
      width: 40px; height: 40px;
      border: 3px solid rgba(34, 197, 94, 0.2);
      border-top-color: #22c55e;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 1.5rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    h1 { font-size: 1.25rem; font-weight: 600; margin: 0 0 0.5rem; }
    p { font-size: 0.875rem; color: #a1a1aa; margin: 0 0 1rem; }
    .btn {
      display: inline-block;
      background: #22c55e;
      color: #000;
      font-weight: 600;
      padding: 0.75rem 2rem;
      border-radius: 0.5rem;
      text-decoration: none;
      font-size: 1rem;
      margin-top: 0.5rem;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="spinner" id="spinner"></div>
    <h1 id="title">Logging you in...</h1>
    <p id="subtitle">Opening FARZii...</p>
    <div id="fallback" class="hidden">
      <a class="btn" href="${escapeHtml(customSchemeUrl)}" id="openAppBtn">
        Open FARZii
      </a>
      <br><br>
      <a href="${escapeHtml(cookieFallbackUrl)}" style="color: #22c55e; font-size: 0.8rem;">
        Still not working? Tap here
      </a>
    </div>
  </div>
  <script>
    // Strategy 1: Hidden iframe (doesn't replace page if scheme fails)
    var iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = ${JSON.stringify(customSchemeUrl)};
    document.body.appendChild(iframe);

    // Strategy 2: Direct location change after short delay
    setTimeout(function() {
      window.location.href = ${JSON.stringify(customSchemeUrl)};
    }, 300);

    // Strategy 3: Cookie fallback after 3 seconds
    setTimeout(function() {
      window.location.href = ${JSON.stringify(cookieFallbackUrl)};
    }, 3000);

    // Strategy 4: Show manual button after 6 seconds
    setTimeout(function() {
      document.getElementById('spinner').style.display = 'none';
      document.getElementById('title').textContent = 'Almost there!';
      document.getElementById('subtitle').textContent = 'Tap the button to open the app:';
      document.getElementById('fallback').className = '';
    }, 6000);
  </script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache",
    },
  });
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
