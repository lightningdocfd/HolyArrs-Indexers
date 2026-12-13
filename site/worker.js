// indexers.holyarrs.com: the list of sites HolyArrs can search, whether each
// one answers right now, and the signed card list the app downloads.
// The signed file is served as published on the repo's "published" branch;
// the app checks its signature, so this Worker is only transport.

const REPO = "HolyArrs/HolyArrs-Indexers";
const LIST = `https://raw.githubusercontent.com/${REPO}/published/cards.signed.json`;
const REQUEST = `https://github.com/${REPO}/issues/new?template=request-a-site.yml`;
const REPORT = `https://github.com/${REPO}/issues/new?template=report-a-site.yml`;
const CONTACT = "support@holyarrs.com";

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
        return new Response(page(await cards(), await status(env)), {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      default:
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

function badge(st) {
  if (!st) return `<span class="st unknown">Not checked yet</span>`;
  const when = new Date(st.at).toUTCString().replace(" GMT", " UTC");
  return st.ok
    ? `<span class="st up" title="Checked ${esc(when)}">Answering</span>`
    : `<span class="st down" title="Checked ${esc(when)}">Not answering</span>`;
}

function page(list, st) {
  const rows = list.map((c) => `
      <tr>
        <td><b>${esc(c.name)}</b><div class="about">${esc(c.about)}</div></td>
        <td>${(c.kinds || []).map((k) => esc(KIND[k] || k)).join(", ")}</td>
        <td>${(c.languages || []).map((l) => esc(lang(l))).join(", ") || "Any"}</td>
        <td>${c.private ? "Private" : "Public"}</td>
        <td>${badge(st[c.id])}</td>
      </tr>`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HolyArrs Indexers: the sites HolyArrs can search</title>
<meta name="description" content="Every site HolyArrs can search, kept as small cards anyone can add to.">
<style>
  :root { color-scheme: dark light; --bg:#0b0d12; --fg:#e8eaf0; --mute:#9aa1b2; --line:#232838; --up:#2fbf71; --down:#e5534b; --acc:#3b82f6; }
  @media (prefers-color-scheme: light) { :root { --bg:#fafafa; --fg:#14161c; --mute:#5b6273; --line:#e3e5ec; } }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 980px; margin: 0 auto; padding: 48px 20px 64px; }
  h1 { font-size: 28px; margin: 0 0 8px; }
  p { color: var(--mute); margin: 0 0 16px; max-width: 640px; }
  .actions { display:flex; gap:12px; flex-wrap:wrap; margin: 24px 0 32px; }
  .btn { display:inline-block; padding:10px 16px; border-radius:8px; border:1px solid var(--line); color:var(--fg); text-decoration:none; font-weight:600; }
  .btn.main { background:var(--acc); border-color:var(--acc); color:#fff; }
  table { width:100%; border-collapse:collapse; }
  th, td { text-align:left; padding:12px 10px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { font-size:12px; text-transform:uppercase; letter-spacing:.06em; color:var(--mute); font-weight:600; }
  .about { color:var(--mute); font-size:13px; margin-top:2px; }
  .st { white-space:nowrap; font-size:13px; font-weight:600; }
  .st::before { content:""; display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:6px; background:var(--mute); }
  .st.up::before { background:var(--up); } .st.down::before { background:var(--down); }
  footer { margin-top:40px; font-size:13px; color:var(--mute); }
  footer a { color:inherit; }
  @media (max-width: 680px) {
    thead { display:none; } tr { display:block; padding:12px 0; border-bottom:1px solid var(--line); }
    td { display:block; border:0; padding:2px 0; }
  }
</style>
</head>
<body>
<main>
  <h1>HolyArrs Indexers</h1>
  <p>${list.length} sites HolyArrs can search. Each one is a small card with no code in it. HolyArrs downloads the signed list once a day, so a new or fixed card reaches every install without an app update.</p>
  <div class="actions">
    <a class="btn main" href="${REQUEST}">Submit a site</a>
    <a class="btn" href="${REPORT}">Report a broken site</a>
    <a class="btn" href="https://github.com/${REPO}">Write a card</a>
  </div>
  <table>
    <thead><tr><th>Site</th><th>Has</th><th>Languages</th><th>Access</th><th>Right now</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="5">The list is not published yet.</td></tr>`}</tbody>
  </table>
  <footer>
    <p>"Right now" is whether the site's front page answered our check in the last 6 hours. This page lists sites only: it hosts nothing and links to no releases.</p>
    <p>Run a site and want it off this list? Email <a href="mailto:${CONTACT}">${CONTACT}</a> and it leaves with the next list. · <a href="https://holyarrs.com">HolyArrs.com</a></p>
  </footer>
</main>
</body>
</html>`;
}
