// Sites written into the app itself rather than as cards; listed so the page shows every site HolyArrs searches.
import BUILTIN from "./builtin.json";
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
// The page lives at holyarrs.com/add-ons/indexers/; indexers.holyarrs.com redirects there.
const BASE = "/add-ons/indexers";
const HOME = `${SITE}${BASE}/`;
// The share cover follows holyarrs.com's seasonal covers; swap the file with the season.
const COVER = "xmas-indexers-1200x630.jpg";
const COVER_SRC = `https://raw.githubusercontent.com/${REPO}/main/website/img/${COVER}`;
// The shell (header, footer, styles) comes from the plugins page, the closest page in kind.
const SHELL = `${SITE}/add-ons/plugins/`;

function langBoxes(ls) {
  if (!ls.length) return `<span class="ix-lc">ANY</span>`;
  const box = (l) => `<span class="ix-lc" data-tip="${esc(lang(l))}">${FLAG[l] ? `<img src="${BASE}/flag/${FLAG[l]}.png" alt="" width="22" height="15" loading="lazy">` : ""}${esc(l.toUpperCase())}</span>`;
  if (ls.length <= 2) return ls.map(box).join("");
  return box(ls[0]) + `<span class="ix-lc ix-more" data-tip="${esc(ls.slice(1).map(lang).join(", "))}">+${ls.length - 1}</span>`;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Not allowed", { status: 405 });
    if (url.pathname === BASE) return Response.redirect(HOME, 301);
    // Same answers with or without the /add-ons/indexers prefix.
    if (url.pathname.startsWith(BASE + "/")) url.pathname = url.pathname.slice(BASE.length);
    switch (url.pathname) {
      case "/cards.signed.json": {
        const r = await fetch(LIST, { cf: { cacheTtl: 300, cacheEverything: true } });
        if (!r.ok) return new Response("Not published yet", { status: 404 });
        return new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
      }
      case "/status.json":
        return Response.json(await status(env), { headers: { "cache-control": "public, max-age=300" } });
      case `/img/social/${COVER}`: {
        const r = await fetch(COVER_SRC, { cf: { cacheTtl: 86400, cacheEverything: true } });
        return new Response(r.body, { status: r.status, headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" } });
      }
      case (url.pathname.match(/^\/flag\/[a-z]{2}\.png$/) || {}).input: {
        const r = await fetch(`https://flagcdn.com/w80/${url.pathname.slice(6)}`, { cf: { cacheTtl: 604800, cacheEverything: true } });
        return new Response(r.body, { status: r.status, headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      }
      case "/robots.txt":
        return new Response(`User-agent: *\nAllow: /\nSitemap: ${HOME}sitemap.xml\n`, { headers: { "content-type": "text/plain" } });
      case "/sitemap.xml":
        return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${HOME}</loc><changefreq>daily</changefreq></url></urlset>\n`, { headers: { "content-type": "application/xml" } });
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
  if (!r.ok) return [...BUILTIN];
  try {
    const s = await r.json();
    const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.payload), (ch) => ch.charCodeAt(0))));
    const ids = new Set((payload.cards || []).map((c) => c.id));
    return [...(payload.cards || []), ...BUILTIN.filter((c) => !ids.has(c.id))].sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [...BUILTIN];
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
const ICON = {
  movie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>',
  tv: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="1"/><path d="M8 3l4 4 4-4"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/></svg>',
  game: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6l-.6-.6H9.6l-.6.6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v3M5.5 12.5h3M16 11.5h.01M18 13.5h.01"/></svg>',
  music: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="17" r="3"/><circle cx="17" cy="15" r="3"/><path d="M10 17V5l10-2v12"/></svg>',
};
// Books covers audiobooks, and Games covers ROMs: one icon each.
const ORDER = ["movie", "tv", "music", "book", "game"];
const SAME = { audiobook: "book", rom: "game" };
const has = (c, k) => (c.kinds || []).some((x) => (SAME[x] || x) === k);
// A flag sits faded behind each language code. A language is not a country,
// so the flag is only a hint; the code and its name carry the meaning.
const FLAG = { en: "us", ja: "jp", zh: "cn", ko: "kr", es: "es", pt: "pt", fr: "fr", de: "de", it: "it", ru: "ru", uk: "ua",
  pl: "pl", nl: "nl", sv: "se", tr: "tr", ar: "sa", hi: "in", th: "th", vi: "vn", id: "id", he: "il", el: "gr", cs: "cz", hu: "hu" };
// One access column answers two questions: who can join, and whether you sign in.
// A private site always needs an account, so only three states exist.
const ACCESS = {
  open: { word: "OPEN", tip: "Public, no account needed", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>' },
  signup: { word: "SIGN-UP", tip: "Public, free account needed", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21a8 8 0 0 1 16 0z" fill="currentColor"/></svg>' },
  private: { word: "PRIVATE", tip: "Private, invite only", svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V7a4 4 0 0 1 8 0v4"/><rect x="5" y="11" width="14" height="10" rx="1" fill="currentColor"/></svg>' },
};
const access = (c) => (c.private ? "private" : c.sign_in && c.sign_in.type && c.sign_in.type !== "none" ? "signup" : "open");
// How the file reaches you. Cards are torrent sites unless they say otherwise.
const PROTO = {
  torrent: ["TORRENT", "Downloaded from other people through a torrent client", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0z"/><path d="M5 8h4M15 8h4"/></svg>'],
  usenet: ["USENET", "Downloaded from a news server; the site gives an NZB file", '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="15" height="16" rx="1"/><path d="M18 8h3v10a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4"/></svg>'],
  direct: ["DIRECT", "A plain web download from the site itself", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>'],
};
const proto = (c) => (PROTO[c.protocol] ? c.protocol : "torrent");
const KIND = { movie: "Movies", tv: "Shows", music: "Music", anime: "Anime", book: "Books", audiobook: "Books", game: "Games", rom: "Games" };
const LANG = new Intl.DisplayNames(["en"], { type: "language" });
const lang = (l) => { try { return LANG.of(l); } catch { return l; } };
const TITLE = "HolyArrs Indexers";
const DESC = "Indexers for HolyArrs, the self-hosted app for movies, shows and music. Every site it can search is a small signed card, and you can see which ones answer right now.";

// A site that answers 401, 403 or 429 is online but turned our check away (often a bot check),
// so it gets its own yellow state instead of counting as fully up.
const nowOf = (st) => (!st ? "unknown" : !st.ok ? "down" : [401, 403, 429].includes(st.code) ? "limited" : "up");
const NOW = {
  up: ["UP", "Answered our check"],
  limited: ["LIMITED", "Online, but turned our check away"],
  down: ["DOWN", "No answer or a server error"],
  unknown: ["NEW", "Not checked yet"],
};
// What a reply code means, in plain words, for the status hover text.
const CODE = {
  200: ["OK", "The front page loaded normally."],
  301: ["Moved", "The site sent us to its new address, which answered."],
  302: ["Redirect", "The site sent us on to another page, which answered."],
  401: ["Unauthorized", "The site wants a sign-in before it shows anything."],
  403: ["Forbidden", "The site is online but refused our automated check, often with a bot check. Searches from HolyArrs may still work."],
  404: ["Not found", "The site is online, but its front page is missing. Its search usually still works."],
  429: ["Too many requests", "The site is online but is limiting how often it can be asked. Try again later."],
  500: ["Server error", "The site's server failed while answering."],
  502: ["Bad gateway", "Something in front of the site could not reach it."],
  503: ["Unavailable", "The site is down for now, often for upkeep or overload."],
  504: ["Gateway timeout", "Something in front of the site waited too long for it."],
  520: ["Unknown error", "The site's protection service got an odd reply from it."],
  521: ["Web server down", "The site's protection service could not reach it."],
  522: ["Connection timed out", "The site's protection service timed out reaching it."],
  0: ["No answer", "The site did not answer within 15 seconds, or its address could not be found."],
};
function state(st) {
  const k = nowOf(st), [word, tip] = NOW[k];
  let text = word[0] + word.slice(1).toLowerCase();
  if (st) {
    const [name, means] = CODE[st.code] || [st.code >= 500 ? "Server error" : st.code >= 400 ? "Refused" : "Answered", st.code >= 500 ? "The site's server had a problem." : st.code >= 400 ? "The site turned the request away." : "The site answered."];
    const h = Math.round((Date.now() - new Date(st.at)) / 36e5);
    text += ` · ${st.code ? st.code + " " + name : name}\nChecked ${h < 1 ? "under an hour" : h === 1 ? "1 hour" : h + " hours"} ago`;
  }
  return `<span class="pixel ix-st ix-${k}" data-tip="${esc(text)}"><span class="ix-word">${word}</span></span>`;
}

function main(list, st) {
  const up = list.filter((c) => nowOf(st[c.id]) === "up").length;
  const lim = list.filter((c) => nowOf(st[c.id]) === "limited").length;
  const last = Object.values(st).map((x) => Date.parse(x.at)).filter(Boolean).sort().pop();
  const hours = last ? Math.max(0, Math.round((Date.now() - last) / 3600e3)) : null;
  const ago = hours === null ? "" : hours === 0 ? " less than an hour ago" : ` ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const items = list.map((c) => {
    const kinds = [...new Set((c.kinds || []).map((k) => KIND[k] || k))];
    const langs = (c.languages || []).map(lang);
    const now = nowOf(st[c.id]);
    return `<li class="ix-row" data-name="${esc(c.name.toLowerCase())}" data-text="${esc((c.name + " " + c.about).toLowerCase())}" data-has="${esc(kinds.join("|"))}" data-lang="${esc(langs.join("|"))}" data-access="${access(c)}" data-proto="${proto(c)}" data-now="${now}">
      <div class="ix-site"><b>${esc(c.name)}</b><span title="${esc(c.about)}">${esc(c.about)}</span></div>
      <div class="ix-has" aria-label="${esc(kinds.join(", "))}">${ORDER.map((k) => has(c, k) ? `<span class="ix-k" data-tip="${KIND[k]}">${ICON[k]}<span>${KIND[k]}</span></span>` : `<span class="ix-k ix-no" data-tip="No ${KIND[k].toLowerCase()}" aria-hidden="true">${ICON[k]}</span>`).join("")}</div>
      <div class="ix-lang" aria-label="${esc(langs.join(", ") || "Any language")}">${langBoxes(c.languages || [])}</div>
      <div class="ix-pr" data-tip="${{torrent:"Torrent",usenet:"Usenet",direct:"Direct"}[proto(c)]}"><span class="ix-ac">${PROTO[proto(c)][2]}<span class="ix-word">${PROTO[proto(c)][0]}</span></span></div>
      <div class="ix-access" data-tip="${{open:"Public",signup:"Sign-up",private:"Private"}[access(c)]}"><span class="ix-ac">${ACCESS[access(c)].svg}<span class="ix-word">${ACCESS[access(c)].word}</span></span></div>
      <div class="ix-now">${state(st[c.id])}</div>
    </li>`;
  }).join("");
  const picker = (name, label, items) => `<div class="ix-field"><span id="ix-${name}-l">${label}</span><div class="ix-pick">
          <input type="hidden" name="${name}" value="">
          <button type="button" class="ix-pick__btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="ix-${name}-l"><span class="ix-pick__val">All</span></button>
          <ul class="ix-pick__list" role="listbox" aria-labelledby="ix-${name}-l" hidden>
            <li role="option" data-v="" aria-selected="true" tabindex="-1">All</li>
            ${items.map(([v, html, tip]) => `<li role="option" data-v="${esc(v)}" aria-selected="false" tabindex="-1"${tip ? ` title="${esc(tip)}"` : ""}>${html}</li>`).join("")}
          </ul></div></div>`;
  const langCodes = [...new Set(list.flatMap((c) => c.languages || []))].sort((a, b) => lang(a).localeCompare(lang(b)));
  const opts = (vals) => [...new Set(vals)].sort().map((v) => `<option>${esc(v)}</option>`).join("");
  const allKinds = ["Movies", "Shows", "Music", "Books", "Games", ...list.flatMap((c) => (c.kinds || []).map((k) => KIND[k] || k))];
  const allLangs = list.flatMap((c) => (c.languages || []).map(lang));
  return `
    <section class="tv-stage tv-stage--indexers ix-stage">
      <div class="tv-stage__sky" aria-hidden="true"></div>
      <div class="tv-stage__in">
        <div class="tv-stage__copy">
          <h1>Search more with HolyArrs.</h1>
          <p class="tv-lede">${list.length} sites, each one a small card with no code in it. HolyArrs downloads the signed list once a day, so a new or fixed site reaches every install without an update.</p>
          <div class="tv-cta"><a class="box box--red" href="${REQUEST}">Submit a site</a><a class="box" href="${REPORT}">Report a broken site</a><a class="box" href="https://github.com/${REPO}">Write a card</a></div>
        </div>
      </div>
    </section>
    <section class="tv-sec" id="list">
      <h2>Sites you can search</h2>
      <form class="ix-filters" role="search" onsubmit="return false">
        <label><span>Search</span><input type="search" name="q" placeholder="A site name or &quot;anime&quot;" autocomplete="off"></label>
        <div class="ix-field"><span id="ix-has-l">Category</span><div class="ix-pick">
          <input type="hidden" name="has" value="">
          <button type="button" class="ix-pick__btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="ix-has-l"><span class="ix-pick__val">All</span></button>
          <ul class="ix-pick__list" role="listbox" aria-labelledby="ix-has-l" hidden>
            <li role="option" data-v="" aria-selected="true" tabindex="-1">All</li>
            ${ORDER.map((k) => `<li role="option" data-v="${KIND[k]}" aria-selected="false" tabindex="-1"><span class="ix-k">${ICON[k]}</span>${KIND[k]}</li>`).join("")}
          </ul></div></div>
        ${picker("lang", "Language", langCodes.map((l) => [lang(l), `<span class="ix-lc">${FLAG[l] ? `<img src="${BASE}/flag/${FLAG[l]}.png" alt="" width="22" height="15">` : ""}${esc(l.toUpperCase())}</span>${esc(lang(l))}`]))}
        ${picker("proto", "Protocol", Object.keys(PROTO).map((k) => [k, `<span class="ix-ac">${PROTO[k][2]}<span>${PROTO[k][0]}</span></span>`, PROTO[k][1]]))}
        ${picker("access", "Access", ["open", "signup", "private"].map((k) => [k, `<span class="ix-ac">${ACCESS[k].svg}<span>${ACCESS[k].word}</span></span>`, ACCESS[k].tip]))}
        ${picker("now", "Status", ["up", "limited", "down", "unknown"].map((k) => [k, `<span class="pixel ix-st ix-${k}">${NOW[k][0]}</span>`, NOW[k][1]]))}
      </form>
      <p class="ix-count" aria-live="polite"></p>
      <ul class="ix-list">
        <li class="ix-row ix-head"><button type="button" data-sort="name" aria-sort="ascending">Site</button><button type="button" data-sort="has">Category</button><button type="button" data-sort="lang">Languages</button><button type="button" data-sort="proto">Protocol</button><button type="button" data-sort="access">Access</button><button type="button" data-sort="now">Status</button></li>
        ${items || "<li class=\"ix-row\">The list is not published yet.</li>"}
      </ul>
      ${SCRIPT}
      <p class="ix-note">This page lists sites only. It hosts nothing and links to no releases. Run a site and want it off the list? Email <a href="mailto:${CONTACT}">${CONTACT}</a> and it leaves with the next list.</p>
    </section>`;
}

// Filter and sort run in the page; with scripts off the full list still shows.
const SCRIPT = `<script>
(() => {
  const list = document.querySelector(".ix-list"), f = document.querySelector(".ix-filters"), count = document.querySelector(".ix-count");
  const rows = [...list.querySelectorAll(".ix-row:not(.ix-head)")];
  const order = { up: 0, limited: 1, unknown: 2, down: 3 };
  let key = "name", dir = 1;
  function apply() {
    const q = f.q.value.trim().toLowerCase();
    let shown = 0;
    for (const r of rows) {
      const d = r.dataset;
      const ok = (!q || d.text.includes(q)) && (!f.has.value || d.has.split("|").includes(f.has.value)) &&
        (!f.lang.value || d.lang.split("|").includes(f.lang.value)) && (!f.access.value || d.access === f.access.value) && (!f.proto.value || d.proto === f.proto.value) &&
        (!f.now.value || d.now === f.now.value);
      r.hidden = !ok; shown += ok;
    }
    const val = (r) => key === "now" ? order[r.dataset.now] : key === "access" ? { open: 0, signup: 1, private: 2 }[r.dataset.access] : (r.dataset[key] || "").toLowerCase();
    rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : a.dataset.name.localeCompare(b.dataset.name)) * dir).forEach((r) => list.append(r));
    count.textContent = shown === rows.length ? rows.length + " sites" : shown + " of " + rows.length + " sites";
  }
  // Each dropdown field is exactly as wide as its open menu.
  const fit = () => { for (const pick of document.querySelectorAll(".ix-pick")) {
    const m = pick.querySelector("ul"); m.style.cssText = "visibility:hidden;width:max-content;min-width:0"; m.hidden = false;
    let w = m.getBoundingClientRect().width;
    // The closed field must also fit the longest choice once it is picked.
    const b = pick.querySelector("button"), v = b.querySelector(".ix-pick__val"), keep = v.innerHTML;
    b.style.width = "max-content";
    for (const li of m.querySelectorAll("li")) { v.innerHTML = li.innerHTML; w = Math.max(w, b.getBoundingClientRect().width); }
    v.innerHTML = keep; b.style.width = "";
    pick.closest(".ix-field").style.setProperty("--w", Math.ceil(w) + 1 + "px");
    m.hidden = true; m.style.cssText = "";
  } };
  // Measure again once the pixel font has loaded; the fallback font is wider.
  fit(); document.fonts && document.fonts.ready.then(fit); addEventListener("load", fit); if (document.fonts) document.fonts.onloadingdone = fit;
  f.addEventListener("input", apply);
  for (const pick of document.querySelectorAll(".ix-pick")) {
    const btn = pick.querySelector("button"), menu = pick.querySelector("ul"), val = pick.querySelector("input");
    const items = [...menu.children];
    const open = (on) => { menu.hidden = !on; btn.setAttribute("aria-expanded", on); if (on) (items.find((i) => i.getAttribute("aria-selected") === "true") || items[0]).focus(); };
    const choose = (li) => {
      for (const i of items) i.setAttribute("aria-selected", i === li);
      val.value = li.dataset.v; pick.querySelector(".ix-pick__val").innerHTML = li.innerHTML;
      open(false); btn.focus(); apply();
    };
    btn.addEventListener("click", () => open(menu.hidden));
    menu.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) choose(li); });
    menu.addEventListener("keydown", (e) => {
      const at = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(at + 1, items.length - 1)].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[Math.max(at - 1, 0)].focus(); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(document.activeElement); }
      else if (e.key === "Escape" || e.key === "Tab") { open(false); if (e.key === "Escape") btn.focus(); }
    });
    document.addEventListener("click", (e) => { if (!pick.contains(e.target)) open(false); });
  }
  list.querySelector(".ix-head").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    dir = key === b.dataset.sort ? -dir : 1; key = b.dataset.sort;
    for (const x of list.querySelectorAll(".ix-head button")) x.removeAttribute("aria-sort");
    b.setAttribute("aria-sort", dir > 0 ? "ascending" : "descending");
    apply();
  });
  apply();
})();
</script>`;

const STYLE = `<style>
  .ix-stage .tv-stage__in { grid-template-columns: 1fr; }
  .ix-note { color: var(--muted, inherit); max-width: 70ch; margin: 12px 0 24px; }
  .ix-note a { color: inherit; }
  .ix-list { list-style: none; margin: 0 0 24px; padding: 0; border: 1px solid var(--ink); background: var(--paper-2, var(--paper)); box-shadow: 3px 3px 0 var(--shadow, var(--ink)); }
  .ix-row { display: grid; grid-template-columns: minmax(0, 1fr) 106px 120px 69px 50px 46px; gap: 16px; align-items: baseline; padding: 10px 20px; border-top: 1px solid var(--line); }
  .ix-row:first-child { border-top: 0; }
  .ix-head { font: 400 12px/1 var(--pixel); text-transform: uppercase; letter-spacing: var(--pixel-tracking); word-spacing: var(--pixel-word-spacing); color: var(--muted, inherit); padding-block: 14px; }
  .ix-head button { all: unset; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
  .ix-head button:focus-visible { outline: 2px solid var(--red, #d22f25); outline-offset: 3px; }
  .ix-head button::after { content: "\\2195"; opacity: .35; }
  .ix-head [data-sort="proto"], .ix-head [data-sort="access"], .ix-head [data-sort="now"] { position: relative; }
  .ix-head [data-sort="proto"]::after, .ix-head [data-sort="access"]::after, .ix-head [data-sort="now"]::after { position: absolute; left: 100%; margin-left: 2px; font-size: 10px; }
  .ix-head button[aria-sort="ascending"]::after { content: "\\2191"; opacity: 1; }
  .ix-head button[aria-sort="descending"]::after { content: "\\2193"; opacity: 1; }
  .ix-filters { display: grid; grid-template-columns: minmax(0, 1fr) repeat(5, auto); gap: 12px; margin: 0 0 12px; }
  @media (min-width: 761px) { .ix-filters .ix-field { width: var(--w, 140px); min-width: 0; } .ix-filters .ix-field .ix-pick__list { width: 100%; min-width: 0; } }
  .ix-filters label, .ix-field { display: grid; gap: 6px; }
  .ix-pick { position: relative; }
  .ix-pick__btn { all: unset; box-sizing: border-box; width: 100%; min-height: 44px; padding: 10px 36px 10px 12px; border: 1px solid var(--ink); background: var(--paper-2, var(--paper)); color: var(--ink); font: 400 15px/1.2 var(--sans); cursor: pointer; position: relative; }
  .ix-pick__btn::after { content: ""; position: absolute; right: 14px; top: 50%; width: 7px; height: 7px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: translateY(-70%) rotate(45deg); }
  .ix-pick__btn:focus-visible { outline: 2px solid var(--red, #d22f25); outline-offset: 2px; }
  .ix-pick__val, .ix-pick__list li { display: flex; align-items: center; gap: 8px; }
  .ix-pick__list { position: absolute; z-index: 5; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px 0; list-style: none; border: 1px solid var(--ink); background: var(--paper-2, var(--paper)); box-shadow: 3px 3px 0 var(--shadow, var(--ink)); }
  .ix-pick__list li { padding: 5px 3px 5px 8px; font: 400 15px/1.2 var(--sans); cursor: pointer; }
  .ix-pick__list li:hover, .ix-pick__list li:focus { background: var(--ink); color: var(--paper); outline: none; }
  .ix-pick__list li[aria-selected="true"] { font-weight: 600; }
  .ix-pick__list { min-width: max-content; right: auto; width: max(100%, max-content); }
  .ix-pick__list li, .ix-pick__val { white-space: nowrap; }
  .ix-pick .ix-lc, .ix-pick .ix-ac, .ix-pick .ix-k { flex: none; white-space: nowrap; }
  .ix-pick__list li:hover .ix-lc, .ix-pick__list li:focus .ix-lc { border-color: var(--paper); }
  .ix-pick__val .ix-lc + *, .ix-pick__val .ix-ac { white-space: nowrap; }
  .ix-pick__btn { overflow: hidden; white-space: nowrap; }
  .ix-filters span { font: 400 12px/1 var(--pixel); text-transform: uppercase; letter-spacing: var(--pixel-tracking); word-spacing: var(--pixel-word-spacing); color: var(--muted, inherit); }
  .ix-filters input, .ix-filters select { font: 400 15px/1.2 var(--sans); color: var(--ink); background: var(--paper-2, var(--paper)); border: 1px solid var(--ink); border-radius: 0; padding: 10px 12px; min-height: 44px; width: 100%; box-sizing: border-box; }
  .ix-count { font-size: 14px; color: var(--muted, inherit); margin: 0 0 12px; }
  .ix-row[hidden] { display: none; }
  .ix-site b { display: block; font: 400 22px/1.15 var(--serif); }
  .ix-site { min-width: 0; }
  .ix-site span { display: block; font-size: 11px; line-height: 1.3; color: var(--muted, inherit); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ix-has, .ix-lang, .ix-access { font-size: 15px; }
  .ix-ac { display: inline-flex; align-items: center; gap: 6px; font: 400 13px/1 var(--pixel); letter-spacing: var(--pixel-tracking); word-spacing: .15em; white-space: nowrap; }
  .ix-ac svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .ix-has { display: flex; flex-wrap: nowrap; gap: 4px; }
  .ix-k { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
  .ix-k svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .ix-k > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .ix-k svg { width: 18px; height: 18px; }
  .ix-k.ix-no { opacity: .2; }
  .ix-lang { display: flex; flex-wrap: nowrap; gap: 6px; }
  .ix-lc { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 7px 0 3px; border: 1px solid var(--ink); font: 400 14px/1 var(--pixel); letter-spacing: var(--pixel-tracking); }
  .ix-row [data-tip] { position: relative; }
  .ix-row [data-tip]:hover::after { content: attr(data-tip); position: absolute; top: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 30; white-space: pre; text-align: left; padding: 6px 9px; background: var(--ink); color: var(--paper); border: 1px solid var(--paper); font: 400 13px/1.35 var(--pixel); letter-spacing: var(--pixel-tracking); text-transform: none; pointer-events: none; }
  .ix-row .ix-st[data-tip]:hover::after { left: auto; right: -8px; transform: none; }
  .ix-more { padding: 0 7px; cursor: help; }
  .ix-lc img { width: 22px; height: 15px; object-fit: cover; border: 1px solid rgba(5, 8, 13, .25); }
  .ix-st { font: 400 12px/1 var(--pixel); text-transform: uppercase; letter-spacing: var(--pixel-tracking); word-spacing: var(--pixel-word-spacing); white-space: nowrap; }
  .ix-st::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px; background: currentColor; }
  .ix-up::before { background: #2fbf71; }
  .ix-down::before { background: var(--red, #d22f25); }
  .ix-row:not(.ix-head) .ix-word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .ix-row:not(.ix-head) .ix-st::before { width: 12px; height: 12px; margin: 0; }
  .ix-row:not(.ix-head) .ix-ac svg { width: 18px; height: 18px; }
  @media (min-width: 761px) {
    .ix-row .ix-pr, .ix-row .ix-access, .ix-row .ix-now { display: flex; justify-content: center; align-self: center; }
    .ix-head [data-sort="proto"], .ix-head [data-sort="access"], .ix-head [data-sort="now"] { justify-self: center; }
  }
  .ix-limited::before { background: #e0a91b; }
  .ix-unknown::before { background: #b7b0a2; }
  @media (max-width: 760px) {
    .ix-filters { grid-template-columns: 1fr 1fr; }
    .ix-filters label:first-child { grid-column: 1 / -1; }
    .ix-head { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    .ix-row { grid-template-columns: 1fr auto auto; gap: 6px 12px; padding: 14px 16px; }
    .ix-pr { grid-column: 2; grid-row: 2; }
    .ix-site { grid-column: 1 / -1; }
    .ix-has, .ix-lang { grid-column: 1; font-size: 14px; }
    .ix-access { grid-column: 3; grid-row: 2; text-align: right; font-size: 14px; }
    .ix-now { grid-column: 2 / -1; grid-row: 3; text-align: right; }
  }
  @media (max-width: 700px) {
    .ix-stage { padding-bottom: 24px; }
    .ix-stage + #list { margin-top: 0; padding-top: 16px; }
  }
</style>`;

function seo(list) {
  const ld = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: TITLE, description: DESC, url: HOME,
    isPartOf: { "@type": "WebSite", name: "HolyArrs", url: SITE + "/" },
    mainEntity: { "@type": "ItemList", numberOfItems: list.length, itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, description: c.about })) },
  };
  return `
<meta property="og:image" content="${HOME}img/social/${COVER}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="HolyArrs Indexers. More sites for HolyArrs to search.">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESC}">
<meta name="twitter:image" content="${HOME}img/social/${COVER}">
<meta name="robots" content="index, follow">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}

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
    .on('meta[property="og:url"], link[rel="canonical"]', { element(el) { el.setAttribute(el.tagName === "link" ? "href" : "content", HOME); } })
    .on('script[type="application/ld+json"], script[src*="holydash"], script[src*="cloudflareinsights"]', { element(el) { el.remove(); } })
    .on('meta[property="og:image"], meta[name="twitter:image"], meta[name="twitter:title"], meta[name="twitter:description"], meta[property^="og:image:"], link[rel="alternate"]', { element(el) { el.remove(); } })
    .on("head", { element(el) { el.append(STYLE + seo(list), { html: true }); } })
    .on("main", { element(el) { el.setInnerContent(main(list, st), { html: true }); } })
    .on("header a[href], footer a[href]", abs("href"))
    .on('a[aria-current="page"]', { element(el) { el.removeAttribute("aria-current"); } })
    .transform(shell);
  return new Response(out.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

