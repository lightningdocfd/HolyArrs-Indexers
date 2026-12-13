// indexers.holyarrs.com: the list of sites HolyArrs can search, whether each
// one answers right now, and the signed card list the app downloads.
// The signed file is served as published on the repo's "published" branch;
// the app checks its signature, so this Worker is only transport.

const REPO = "HolyArrs/HolyArrs-Indexers";
const LIST = `https://raw.githubusercontent.com/${REPO}/published/cards.signed.json`;
const REQUEST = `https://github.com/${REPO}/issues/new?template=request-a-site.yml`;
const REPORT = `https://github.com/${REPO}/issues/new?template=report-a-site.yml`;
const CONTACT = "support@holyarrs.com";
const SITE = "https://holyarrs.com";
// The shell (header, footer, styles) comes from the plugins page, the closest page in kind.
const SHELL = `${SITE}/plugins/`;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Not allowed", { status: 405 });
    switch (url.pathname) {
      case "/cards.signed.json": {
        const r = await fetch(LIST, { cf: { cacheTtl: 300, cacheEverything: true } });
        if (!r.ok) return new Response("Not published yet", { status: 404 });
        return new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
      }
      case "/status.json":
        return Response.json(await status(env), { headers: { "cache-control": "public, max-age=300" } });
      case "/":
        return page(await cards(), await status(env));
      default:
        // The page borrows holyarrs.com's styles, fonts, pictures and scripts.
        if (/\.(css|js|woff2?|svg|png|webp|jpe?g|ico)$/.test(url.pathname)) {
          return fetch(SITE + url.pathname + url.search, { cf: { cacheTtl: 3600, cacheEverything: true } });
        }
        return new Response("Not found", { status: 404 });
    }
  },

  // Every 6 hours: does each site's front page answer?
  async scheduled(_ev, env) {
    const out = {};
    for (const c of await cards()) {
      const addr = (c.addresses || [])[0];
      if (!addr) continue;
      let ok = false, code = 0;
      try {
        const r = await fetch(addr, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "HolyArrs-Indexers status check" } });
        code = r.status;
        ok = r.status < 500;
      } catch { /* no answer */ }
      out[c.id] = { ok, code, at: new Date().toISOString() };
    }
    await env.STATUS.put("status", JSON.stringify(out));
  },
};

async function cards() {
  const r = await fetch(LIST, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) return [];
  try {
    const s = await r.json();
    const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.payload), (ch) => ch.charCodeAt(0))));
    return (payload.cards || []).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

async function status(env) {
  try {
    return JSON.parse((await env.STATUS.get("status")) || "{}");
  } catch {
    return {};
  }
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const KIND = { movie: "Movies", tv: "Shows", music: "Music", anime: "Anime", book: "Books" };
const LANG = new Intl.DisplayNames(["en"], { type: "language" });
const lang = (l) => { try { return LANG.of(l); } catch { return l; } };
const TITLE = "HolyArrs indexers";
const DESC = "Every site HolyArrs can search, kept as small signed cards anyone can add to.";

function state(st) {
  if (!st) return `<span class="pl-card__badge pixel">Not checked yet</span>`;
  const when = new Date(st.at).toUTCString().replace(" GMT", " UTC");
  return `<span class="pl-card__badge pixel ix-st ${st.ok ? "ix-up" : "ix-down"}" title="Checked ${esc(when)}">${st.ok ? "Answering" : "Not answering"}</span>`;
}

function main(list, st) {
  const up = list.filter((c) => st[c.id]?.ok).length;
  const items = list.map((c) => `<li class="pl-card"><div class="pl-card__link">
      <span class="pl-card__name">${esc(c.name)}</span>
      <span class="pl-card__by">${(c.kinds || []).map((k) => esc(KIND[k] || k)).join(" · ")}</span>
      <span class="pl-card__tags"><i>${c.private ? "Private" : "Public"}</i>${(c.languages || []).map((l) => `<i>${esc(lang(l))}</i>`).join("")}</span>
      <span class="pl-card__sum">${esc(c.about)}</span>
      ${state(st[c.id])}
    </div></li>`).join("");
  return `
    <section class="tv-stage ix-stage">
      <div class="tv-stage__in">
        <div class="tv-stage__copy">
          <h1>The sites HolyArrs searches.</h1>
          <p class="tv-lede">${list.length} sites, each one a small card with no code in it. HolyArrs downloads the signed list once a day, so a new or fixed site reaches every install without an update.</p>
          <div class="tv-cta"><a class="box box--red" href="${REQUEST}">Submit a site</a><a class="box" href="${REPORT}">Report a broken site</a><a class="box" href="https://github.com/${REPO}">Write a card</a></div>
        </div>
      </div>
    </section>
    <section class="tv-sec" id="list">
      <h2>Sites you can search</h2>
      <p class="ix-note">${up} of ${list.length} answered our last check. We check each site's front page every 6 hours.</p>
      <ul class="pl-grid">${items || "<li>The list is not published yet.</li>"}</ul>
      <p class="ix-note">This page lists sites only. It hosts nothing and links to no releases. Run a site and want it off the list? Email <a href="mailto:${CONTACT}">${CONTACT}</a> and it leaves with the next list.</p>
    </section>`;
}

const STYLE = `<style>
  .ix-stage .tv-stage__in { grid-template-columns: 1fr; }
  .ix-note { color: var(--muted, inherit); max-width: 70ch; margin: 12px 0 24px; }
  .ix-note a { color: inherit; }
  .pl-card__link { cursor: default; }
  .ix-st::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px; background: currentColor; }
  .ix-up::before { background: #2fbf71; }
  .ix-down::before { background: var(--red, #d22f25); }
  @media (max-width: 700px) {
    .ix-stage { padding-bottom: 24px; }
    .ix-stage + #list { margin-top: 0; padding-top: 16px; }
  }
</style>`;

// page puts our list inside holyarrs.com's plugins page: same header, footer,
// fonts and styles, so it always matches the main site.
async function page(list, st) {
  const shell = await fetch(SHELL, { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!shell.ok) return new Response("Try again in a minute", { status: 502 });
  const abs = (attr) => ({
    element(el) {
      const v = el.getAttribute(attr) || "";
      if (v.startsWith("/") && !v.startsWith("//")) el.setAttribute(attr, SITE + v);
      else if (v.startsWith("#")) el.setAttribute(attr, SITE + "/" + v);
    },
  });
  const out = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(TITLE); } })
    .on('meta[name="description"], meta[property="og:description"]', { element(el) { el.setAttribute("content", DESC); } })
    .on('meta[property="og:title"]', { element(el) { el.setAttribute("content", TITLE); } })
    .on('meta[property="og:url"], link[rel="canonical"]', { element(el) { el.setAttribute(el.tagName === "link" ? "href" : "content", "https://indexers.holyarrs.com/"); } })
    .on('script[type="application/ld+json"], script[src*="holydash"], script[src*="cloudflareinsights"]', { element(el) { el.remove(); } })
    .on("head", { element(el) { el.append(STYLE, { html: true }); } })
    .on("main", { element(el) { el.setInnerContent(main(list, st), { html: true }); } })
    .on("header a[href], footer a[href]", abs("href"))
    .on('a[aria-current="page"]', { element(el) { el.removeAttribute("aria-current"); } })
    .transform(shell);
  return new Response(out.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
