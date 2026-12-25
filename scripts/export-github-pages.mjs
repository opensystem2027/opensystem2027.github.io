import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const sourceOrigin =
  process.env.STATIC_SOURCE_ORIGIN ?? "http://localhost:4310";
const publicOrigin =
  process.env.PAGES_PUBLIC_ORIGIN ??
  "https://opensystem2027.github.io";
const outputDirectory = "pages-dist";
const routes = ["/", "/venue", "/program", "/links"];
// Add optional analytics only to the exported static site. No Google tag is
// loaded until the visitor explicitly accepts analytics.
const analyticsStyles = `<style>
#gkls-analytics-footer { margin:0 auto; max-width:72rem; padding:12px 20px 24px; font:inherit; font-size:.85rem; color:#51606b; }
#gkls-analytics-footer summary { cursor:pointer; }
#gkls-analytics-footer p { max-width:72ch; margin:8px 0; line-height:1.55; }
#gkls-analytics-footer a, #gkls-consent a { text-decoration:underline; }
#gkls-consent { position:fixed; bottom:16px; right:16px; z-index:1000; width:min(420px,calc(100% - 32px)); box-sizing:border-box; padding:16px; border:1px solid #cad2da; border-radius:10px; background:#fff; color:#243447; box-shadow:0 4px 24px #0002; font:inherit; font-size:.9rem; }
#gkls-consent[hidden], #gkls-settings[hidden] { display:none !important; }
#gkls-consent p { margin:0 0 12px; line-height:1.5; }
#gkls-consent .gkls-consent-actions { display:flex; gap:8px; flex-wrap:wrap; }
#gkls-consent button, #gkls-settings { font:inherit; cursor:pointer; padding:7px 12px; border:1px solid #536779; background:#fff; color:#243447; border-radius:5px; }
</style>`;
const analyticsMarkup = `<section id="gkls-analytics-footer" aria-label="Privacy">
  <details id="gkls-privacy"><summary>Privacy and analytics</summary>
    <p>The workshop organizers use Google Analytics 4, only with your permission, to understand website visits, geographical distribution, referral sources and clicks on the registration link. Google processes technical and usage information (including IP addresses to derive approximate location and pseudonymous analytics cookies). We do not collect registration responses through Analytics or use Analytics for advertising. The user and event data retention setting is two months; aggregated reports may persist longer. Your choice is stored in this browser. You can withdraw consent at any time using Analytics settings below. Withdrawal stops future analytics collection and does not delete previously collected data. Learn <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">how Google uses information</a>. For inquiries, contact <a href="mailto:nakaba@iis.u-tokyo.ac.jp">nakaba@iis.u-tokyo.ac.jp</a>.</p>
  </details>
  <button type="button" id="gkls-settings" hidden>Analytics settings</button>
</section>
<aside id="gkls-consent" aria-label="Analytics consent" hidden>
  <p>We use optional Google Analytics to understand website visits and registration-link clicks. You can accept or decline without affecting access or registration. <a href="#gkls-privacy" id="gkls-privacy-link">Privacy information</a></p>
  <div class="gkls-consent-actions">
    <button type="button" id="gkls-accept">Accept analytics</button>
    <button type="button" id="gkls-decline">Decline analytics</button>
  </div>
</aside>`;
const analyticsScript = `<script>
(function () {
  "use strict";
  const id = "G-EYWBSRJNJF";
  const key = "gkls2027.analyticsConsent.v1";
  const host = "opensystem2027.github.io";
  if (location.hostname !== host || location.protocol !== "https:") return;
  const $ = (id) => document.getElementById(id);
  const panel = $("gkls-consent");
  const settings = $("gkls-settings");
  let active = false;
  const deniedAds = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  function choice() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(value) {
    try { localStorage.setItem(key, value); } catch { /* consent applies to this page only */ }
  }
  function cleanReferrer() {
    try {
      const ref = new URL(document.referrer);
      return ["https:", "http:"].includes(ref.protocol) ? ref.origin + "/" : "";
    } catch { return ""; }
  }
  function start() {
    if (active) return;
    active = true;
    window["ga-disable-" + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { ...deniedAds, analytics_storage: "granted" });
    window.gtag("js", new Date());
    window.gtag("config", id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
      page_referrer: cleanReferrer(),
      cookie_expires: 60 * 60 * 24 * 60,
      cookie_update: false
    });
    const tag = document.createElement("script");
    tag.async = true;
    tag.referrerPolicy = "no-referrer";
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(tag);
  }
  function removeCookies() {
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.trim().split("=")[0];
      if (name === "_ga" || name === "_ga_" + id.slice(2)) {
        for (const domain of ["", "; Domain=" + host]) {
          document.cookie = name + "=; Max-Age=0; Path=/" + domain + "; Secure; SameSite=Lax";
        }
      }
    }
  }
  function stop() {
    window["ga-disable-" + id] = true;
    removeCookies();
    if (active) {
      active = false;
      location.reload();
    }
  }
  function set(value) {
    save(value);
    panel.hidden = true;
    settings.focus({ preventScroll: true });
    if (value === "granted") start();
    else stop();
  }
  settings.hidden = false;
  settings.addEventListener("click", () => { panel.hidden = false; $("gkls-accept").focus(); });
  $("gkls-privacy-link").addEventListener("click", () => { $("gkls-privacy").open = true; });
  $("gkls-accept").addEventListener("click", () => set("granted"));
  $("gkls-decline").addEventListener("click", () => set("denied"));
  window.addEventListener("storage", (event) => {
    if (event.key === key && event.newValue !== "granted") stop();
  });
  document.addEventListener("click", (event) => {
    if (!active || choice() === "denied") return;
    const link = event.target.closest?.("a[href]");
    if (!link) return;
    try {
      const url = new URL(link.href);
      if (url.hostname === "forms.gle" || (url.hostname === "docs.google.com" && url.pathname.startsWith("/forms/"))) {
        window.gtag("event", "registration_click", { send_to: id, transport_type: "beacon" });
      }
    } catch { /* not a registration link */ }
  }, true);
  if (choice() === "granted") start();
  else if (choice() !== "denied") panel.hidden = false;
})();
</script>`;


async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${sourceOrigin}/`);
      if (response.ok) return;
    } catch {
      // The preview server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Preview server did not start at ${sourceOrigin}`);
}

function routeRelativePath(route, target) {
  const rootPrefix = route === "/" ? "./" : "../";
  const [pathWithQuery, hash = ""] = target.split("#", 2);
  const [path, query = ""] = pathWithQuery.split("?", 2);
  const suffix = `${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;

  if (path === "" || path === "/") return `${rootPrefix}${suffix}`;

  const cleanPath = path.replace(/^\/+/, "");
  const isFile = /\.[a-z0-9]+$/i.test(cleanPath);
  return `${rootPrefix}${cleanPath}${isFile ? "" : "/"}${suffix}`;
}

function prepareHtml(route, renderedHtml) {
  const closingHtml = renderedHtml.indexOf("</html>");
  if (closingHtml < 0) {
    throw new Error(`Rendered ${route} did not contain a complete HTML document`);
  }

  const canonicalPath = route === "/" ? "/" : `${route}/`;
  let html = renderedHtml.slice(0, closingHtml + "</html>".length);

  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b[^>]*rel="modulepreload"[^>]*\/?>/gi, "")
    .replace(
      /<link\b[^>]*rel="stylesheet"[^>]*href="\/app\/globals\.css"[^>]*\/?>/gi,
      `<link rel="stylesheet" href="${routeRelativePath(route, "/assets/styles.css")}"/>`,
    )
    .replace(
      /\b(href|src)="\/([^"]*)"/g,
      (_match, attribute, target) =>
        `${attribute}="${routeRelativePath(route, `/${target}`)}"`,
    )
    .replaceAll(`${sourceOrigin}/og.png`, `${publicOrigin}/og.png`)
    .replace(
      "</head>",
      `<link rel="canonical" href="${publicOrigin}${canonicalPath}"/></head>`,
    );

  return html.replace("</head>", analyticsStyles + "</head>")
    .replace("</body>", analyticsMarkup + analyticsScript + "</body>");
}

await waitForServer();
await rm(outputDirectory, { force: true, recursive: true });
await mkdir(outputDirectory, { recursive: true });

const builtAssetsDirectory = join("dist", "client", "assets");
const builtCssFiles = (await readdir(builtAssetsDirectory))
  .filter((fileName) => fileName.endsWith(".css"))
  .sort();
if (builtCssFiles.length === 0) {
  throw new Error("The production build did not contain a stylesheet");
}
const builtCss = await Promise.all(
  builtCssFiles.map((fileName) =>
    readFile(join(builtAssetsDirectory, fileName), "utf8"),
  ),
);
await mkdir(join(outputDirectory, "assets"), { recursive: true });
await writeFile(
  join(outputDirectory, "assets", "styles.css"),
  builtCss.join("\n"),
);

for (const route of routes) {
  const response = await fetch(`${sourceOrigin}${route}`);
  if (!response.ok) {
    throw new Error(`Could not render ${route}: ${response.status}`);
  }

  const destination =
    route === "/"
      ? join(outputDirectory, "index.html")
      : join(outputDirectory, route.slice(1), "index.html");
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, prepareHtml(route, await response.text()));
}

await cp("public", outputDirectory, { recursive: true });
await writeFile(join(outputDirectory, ".nojekyll"), "");

console.log(`Exported ${routes.length} pages to ${outputDirectory}`);
