# How cards work

A card is a JSON file that tells HolyArrs three things about a site: where it is, how to ask it for results, and where each value sits in its answer. HolyArrs ships with built-in readers for the three shapes sites answer in, so a card never holds code.

## From card to results

1. **Load once.** When HolyArrs starts, it checks every card and compiles it: paths are split, selectors parsed, patterns and templates built. A card with a problem is skipped and named in the log; the others carry on.
2. **Build the request.** The search words, IMDb id, season and so on fill the card's slots (`{text}`, `{imdb}`, `{season}`, ...). A query pair whose slot is empty is left out, so an unused `{imdb}` never sends `imdb=`.
3. **Send it.** HolyArrs keeps to the card's pacing, tries the next address in `addresses` if the first one fails, and stops at `timeout_ms`.
4. **Read the answer.** The card's reader walks the answer once and fills each release: title, link or hash, size, seeders, date. A missing magnet is built from the hash; relative links are made whole.
5. **Plain-word errors.** An answer that isn't the result list, a run-out sign-in (`signed_out_if`) or a bot check (`blocked_if`) each get their own message in HolyArrs.

## The readers

| Reader | For | `items` | A field's `from` |
|---|---|---|---|
| `json` | JSON APIs | Path to the list. `*` goes into every entry of a list or object: `data.movies.*.torrents` | A path inside one entry: `size_bytes`, `file.name`. `^` looks one list up: `^title` |
| `rss` | RSS, Torznab, Newznab | not used: every `<item>` is a result | A child's name without its prefix: `seeders` for `<nyaa:seeders>`. `enclosure@url` for an attribute; `attr:seeders` for `<torznab:attr name="seeders">` |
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
- `else` is a second path, read when `from` gives nothing.
- `map` swaps whole values.

## Reader settings

- `date_order`: `"mdy"` when the site writes `12/31/2025`. Day first when left out; a part above 12 settles it either way.
- `trackers`: HolyArrs builds a magnet from the hash with these and uses it before the link.
- `magnet_name`: take the title from the magnet's name.
- `skip_categories`: drop results of these categories.
- `search_text` (top of the card): what `{text}` holds: left out, the title with the episode or year; `title`; `episode_number` (`Show 05`); `imdb` (the IMDb id, else the title).

## Slots

| Slot | Filled with |
|---|---|
| `{text}` | the search words |
| `{imdb}` / `{imdb_number}` | `tt0111161` / `0111161` |
| `{tmdb}`, `{tvdb}` | those ids |
| `{season}`, `{episode}` | numbers |
| `{category}` / `{categories}` | the first / all of the card's `categories` for the kind being searched |
| `{key}`, `{cookie}` | the value from HolyArrs' secret store, for `sign_in` of that type |
| `{page}`, `{limit}` | paging |

In a POST `body`, a string that is only a slot keeps its type: numbers (season, episode, page, limit, ids and category ids) are sent as numbers, `{categories}` as a list, everything else as text, and an empty slot removes its key.

## Versions

`format` is the card format. HolyArrs skips cards with a higher number than it knows, so an older install never breaks on a newer card. New fields arrive with a new `format`.
