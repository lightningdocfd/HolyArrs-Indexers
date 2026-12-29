# How cards work

A card is a JSON file that tells HolyArrs where a site is, how to ask it for results, and where each value sits in its answer. A card never holds code: HolyArrs has a reader built in for each shape sites answer in.

This page is the reference. To write a card, start with [making indexers](making-indexers.md).

- [From card to results](#from-card-to-results)
- [The card](#the-card)
- [Sites read by type](#sites-read-by-type)
- [Requests](#requests)
- [Slots](#slots)
- [The readers](#the-readers)
- [Fields](#fields)
- [Reader settings](#reader-settings)
- [IRC announce entries](#irc-announce-entries)
- [From this repo to HolyArrs](#from-this-repo-to-holyarrs)
- [Versions](#versions)

## From card to results

1. **Check the card.** HolyArrs checks each card when it loads the list. It skips one with a problem and names it in the log.
2. **Build the request.** The search words and the IMDb id fill the card's slots. A query pair whose slot is empty is left out, so an unused `{imdb}` never sends `imdb=`.
3. **Send it.** HolyArrs keeps to the card's pacing and stops waiting after `timeout_ms`.
4. **Read the answer.** The reader walks the answer, up to 8 MB, and fills each result. It builds a missing magnet from the hash and makes relative links whole.
5. **Explain a failure.** An answer that isn't the result list, an expired sign-in (`signed_out_if`) and a bot check (`blocked_if`) each get their own message in HolyArrs.

## The card

| Key | Required | What it is |
|---|---|---|
| `$schema` | | Points your editor at the rules. Keep it |
| `format` | yes | The card format, `1`. Use `2` for a [site read by type](#sites-read-by-type), a `sign_in` with `name` or `where`, or a reader with `free`, `utc_offset` or `error_from`; it needs HolyArrs 1.4.21 or newer |
| `id` | yes | Up to 40 lowercase letters, numbers and dashes. The same as the folder |
| `name` | yes | The site's name, up to 60 characters (about 20 in Chinese or Japanese) |
| `about` | yes | One short line about what the site has, up to 160 characters (about 50 in Chinese or Japanese). It starts with "Experimental." when [nobody here could try the site](making-indexers.md#nobody-here-can-open-it) |
| `languages` | yes | Languages most releases are in, such as `["en"]` |
| `kinds` | yes | `movie`, `tv` and `music`. `book` is in the format, but HolyArrs doesn't search for books yet |
| `private` | yes | `true` when the site needs an account |
| `addresses` | yes | `https://` with no `/` at the end. HolyArrs 1.4.0 uses only the first |
| `sign_in` | yes | `{"type": "none"}`, or `{"type": "cookie"}` for a site that needs the person's browser cookie (HolyArrs 1.4.1 and newer). `{"type": "key"}` for a site that gives a key (format `2`, HolyArrs 1.4.21 and newer). In format `2`, `name` is what the site calls it (up to 40 characters) and `where` says where to find it (up to 160) |
| `pacing` | yes | `gap_ms` between two calls (500 to 600000), `per_hour` at most (1 to 3600), `timeout_ms` (2000 to 60000) |
| `search` | yes | The search [request](#requests) |
| `latest` | | The request for the site's newest list, read without words. Without it HolyArrs only finds releases here by searching, and its **Test** button searches for "linux" |
| `search_text` | | What [`{text}`](#slots) holds |
| `categories` | | The site's own category ids, for kinds the card lists: `{"movie": ["1"], "tv": ["2"]}` |
| `reader` | yes | How to [read the answer](#the-readers) |
| `maintainers` | yes | GitHub names of the people who look after the card |

A card with `uses` has no `search` or `reader`: see the next part.

For a public site, use `gap_ms` 2000 or more and `per_hour` 100 or less, unless the site's own rules say otherwise.

## Sites read by type

Many sites answer in a form HolyArrs already reads. Their card only names it, with `"format": 2` and `uses`:

| `uses` | For | `sign_in` type |
|---|---|---|
| `torznab` | Torrent sites with a Torznab API | `key` or `none` |
| `newznab` | Usenet sites with a Newznab API | `key` or `none` |
| `unit3d` | Trackers that run UNIT3D | `key` |
| `rss` | A torrent feed. It shows the newest releases and can't be searched | `key` or `none` |

```json
{
  "$schema": "../../docs/template/card.schema.json",
  "format": 2,
  "uses": "newznab",
  "id": "example",
  "name": "Example",
  "about": "One short line about what the site has.",
  "languages": ["en"],
  "kinds": ["movie", "tv"],
  "private": true,
  "addresses": ["https://example.org"],
  "sign_in": {"type": "key", "name": "API key", "where": "On the site: Profile, API"},
  "pacing": {"gap_ms": 2000, "per_hour": 100, "timeout_ms": 30000},
  "maintainers": ["your-github-name"]
}
```

- It has no `search`, `latest`, `search_text`, `categories` or `reader`, and no `book` in `kinds`.
- Its folder holds `card.json` only. There is no reader to test, so there is no sample or `expected.json`.
- `feed` is only for `rss`, and needed there: the feed's path, starting with `/`. With a key, put `{key}` in it once, after the `?`.
- `uses` never changes once the card is published. Indexers people already added stay the type they were added as, so another type needs a new card with a new `id`.
- Changing the card reaches only Indexers added from then on.

## Requests

`search` and `latest` have the same keys:

| Key | What it is |
|---|---|
| `path` | Required. What comes after the address, starting with `/` |
| `method` | `GET` (when left out) or `POST` |
| `body` | A JSON object, for `POST` only |
| `headers` | Extra headers. HolyArrs sets `Host` and `Content-Length` itself |

In a `body`, a string that is only a slot keeps its type: numbers and category ids are sent as numbers, `{categories}` as a list, everything else as text. An empty slot removes its key. `{imdb_number}` is sent as a number there and loses its leading zeros, so use `{imdb}` in a body. A body always goes out as `application/json`; a form can't be sent.

## Slots

| Slot | Filled with |
|---|---|
| `{text}` | The search words |
| `{imdb}` / `{imdb_number}` | `tt0111161` / `0111161` |
| `{category}` / `{categories}` | The first / all of the card's `categories` for the kind being searched |

`search` needs `{text}`, `{imdb}` or `{imdb_number}`.

The format also has `{tmdb}`, `{tvdb}`, `{season}`, `{episode}`, `{page}`, `{limit}`, which HolyArrs leaves empty, so don't build a card that depends on one. `{cookie}` holds the person's cookie on a `cookie` card (HolyArrs 1.4.1 and newer), and `{key}` the person's key on a `key` card (format `2`, HolyArrs 1.4.21 and newer). Season and episode are already part of `{text}`.

`search_text` says what `{text}` holds:

| `search_text` | `{text}` is |
|---|---|
| left out | The title with the year, or with the episode: `Show S01E05` |
| `title` | The title alone |
| `episode_number` | The title and the episode's number, as anime sites write it: `Show 05` |
| `imdb` | The IMDb id, or the title when there is none |

- With `imdb`, fill the `imdb` field too. HolyArrs drops every result whose id isn't the one it searched for.
- A `search` with `{imdb}` and no `{text}` is skipped for titles that have no IMDb id.
- For music, `{text}` is the artist and the album.

## The readers

| Reader | For | `items` | A field's `from` |
|---|---|---|---|
| `json` | JSON APIs | Path to the list. `*` goes into every entry of a list or object: `data.movies.*.torrents` | A path inside one entry: `size_bytes`, `file.name`. `^` looks one list up: `^title` |
| `rss` | RSS and Torznab feeds | not used: every `<item>` is a result | A child's name without its prefix: `seeders` for `<nyaa:seeders>`. `enclosure@url` for an attribute; `attr:seeders` for `<torznab:attr name="seeders">` |
| `html` | Result pages | Selector of one result row: `table#results tr.row` | A selector inside the row: `td:nth-child(2)`. `&` is the row itself. Add `"attr": "href"` to read an attribute |

The html reader knows tag, `#id`, `.class`, `[attr]`, `[attr=v]`, `[attr*=v]`, `[attr^=v]`, `[attr$=v]`, `:first-child`, `:last-child`, `:nth-child(n)`, a space (anywhere inside) and `>` (directly inside).

## Fields

| Field | Required | Read as |
|---|---|---|
| `title` | yes | text, spaces tidied |
| `link` or `hash` | one of them | a magnet or a download address; a 40-character or base32 hash |
| `info` | | the release's page on the site |
| `size` | | bytes, or written sizes such as `1.4 GiB` and `700 MB` |
| `seeders`, `leechers`, `grabs` | | whole numbers, `1,204` included |
| `date` | | unix seconds or milliseconds, RFC 3339, RFC 1123 and the usual written forms, in UTC |
| `category` | | the site's own category |
| `imdb` | | `tt0111161` or `111161` |
| `id` | | what tells this release from the others; else the info page, hash or link |
| `language` | | the release's language as the site writes it |
| `free` | | `1`, `true` or `yes`: the download does not count against your ratio. Format `2` |

A field is a short string or an object:

```json
"title": "name",
"title": "{^title} ({^year}) {quality} {type|web=WEBRip,bluray=BluRay} -YTS",
"size":  {"from": "magnet", "re": "[?&]xl=(\\d+)"},
"link":  {"from": "a[href^=magnet]", "attr": "href"},
"seeders": {"from": "status", "map": {"dead": "0"}}
```

- A string with `{ }` is a **template**. `{name|a=A,b=B}` swaps values and drops any it doesn't list.
- `re` keeps the part inside its one `( )` group.
- `attr` reads an attribute instead of the text (`html` only).
- `else` is a second path, read when `from` gives nothing.
- `map` swaps whole values. Write the keys of a `map`, and the left side of `a=A`, in lowercase; they match the site's value in any case.

## Reader settings

- `date_order`: `"mdy"` when the site writes `12/31/2025`. Day first when left out; a part above 12 settles it either way.
- `utc_offset`: how many hours the site's written times are ahead of UTC (-12 to 14), for times that name no zone. Format `2`.
- `error_from`: `json` only, the path to the site's own reason for refusing, such as `error`. HolyArrs shows that reason. In a json answer it looks for `signed_out_if` and `blocked_if` words in the reason only, so a title can't set them off; any other page is still searched whole. Format `2`.
- `trackers`: HolyArrs builds a magnet from the hash with these and uses it before the link.
- `magnet_name`: take the title from the magnet's name.
- `skip_categories`: drop results of these categories.
- `signed_out_if`: words on the page that mean the sign-in ran out. Only for sites with an account.
- `blocked_if`: words in the first 64 KB of the page that mean a bot check or a block, in any case.

## IRC announce entries

Some trackers announce each new release in an IRC channel. An announce entry tells HolyArrs where that channel is and how to read it, so a person picks their site and types only their nick, password and keys. It needs a HolyArrs with IRC announce; older ones ignore entries.

An entry is the folder `announce/<id>/` with three files. Copy [the made-up example](template/announce/example/announce.json).

| File | What it is |
|---|---|
| `announce.json` | The entry, described below |
| `sample.txt` | Announce lines in the site's format, with made-up titles and ids. No nicks, keys or anything else personal |
| `expected.json` | The title, size, category and download address the patterns find. `cardcheck -write announce/<id>` writes it |

| Key | Required | What it is |
|---|---|---|
| `format` | yes | `1`. HolyArrs skips entries with a higher number than it knows |
| `id`, `name`, `about` | yes | As on a card |
| `kinds` | yes | `movie`, `tv`, `music` |
| `network` | yes | `name`, `server` (`host:port`; TLS is always used) and `sign_in`: `none`, `nickserv` or `sasl` |
| `channel` | yes | `name`; `key: true` when the channel has a key; `invite_command` when a bot lets people in, with `{nick}`, `{channel}` and `{invite_key}` filled in |
| `announcers` | yes | The bot nicks that post announces |
| `lines` | yes | One Go regular expression per line of an announce, with named groups. `(?P<title>...)` is needed; `optional: true` marks a line that may be missing |
| `url` | yes | The download address: `https://`, a fixed host, `{group}` for a named group and `{passkey}` for the person's key. One personal key only |
| `free_words` | | The tracker's own words for free in the `freeleech` group. HolyArrs itself knows `freeleech`, `free`, `yes` and `true`, and a `freeleech_percent` of 100. Up to 20 words of 40 characters |
| `fields`, `secret_fields`, `accept_notice`, `multiline_timeout_ms` | | As HolyArrs' own announce rules use them |
| `source` | yes | Where the server, channel and line format came from |
| `maintainers` | yes | GitHub names |

Entry folders take no other keys.

The check holds an entry to the same limits HolyArrs does. `invite_command` goes to a bot, never to a services account such as NickServ, a channel or a list, and HolyArrs shows it before a person sends it. `server` is a public host name.

**What reaches people later.** Changes to `lines`, `fields`, `secret_fields`, `free_words`, `accept_notice` and `multiline_timeout_ms` reach rules already set up. A change to anything else (server, sign-in, channel, invite command, announcers or url) is never applied by itself: HolyArrs tells people, and they add the site again. An entry taken out of the list switches its rules off.

**Where the values may come from.** The site's own help pages or rules, its staff, or what you see in the channel with your own account, if the site lets you share it. Never copy or convert a definition from autobrr or any other GPL program, or from another project's site files. Say which it was in `source`.

## From this repo to HolyArrs

1. Every pull request runs `cardcheck`. It reads each card's saved answer again and compares the results with `expected.json`.
2. After a merge, a workflow puts all cards in one file and signs it. The key is kept in a GitHub environment that only `main` can use.
3. The signed list is served at `https://api.holyarrs.com/addons/indexers/indexers.json`.
4. HolyArrs 1.4.7 and newer fetches it once a day. It uses the list only when the signature is right and the list is newer than the one it has. If anything fails, it keeps the cards it has.

What arrives when:

| Change | Reaches people |
|---|---|
| `search`, `latest`, `search_text`, `categories`, `reader` | Within a day |
| `name`, `addresses`, `pacing`, `kinds` | Within a day, for a site added from then on (HolyArrs 1.4.16 or newer). A site someone already added keeps the address and limits it was added with |
| A new site | Within a day, on HolyArrs 1.4.16 or newer, or 1.4.21 for a format `2` card. One that needs a change in HolyArrs comes with that release |

## Versions

`format` is the card format. HolyArrs skips cards with a higher number than it knows, so an older install never breaks on a newer card. New fields arrive with a new `format`.

Leave a published format `1` card on `1` unless the site can't work without `2`. Older installs skip the new card, and lose the site if it isn't built into them.
