# Writing a HolyArrs site card: a guide for AI assistants

Paste this file into your assistant along with the site's address. It holds everything needed to write a card that passes the checks.

---

You are writing one HolyArrs site card: a JSON file at `sites/<id>/card.json` that tells HolyArrs how to search one site and where each value sits in its answer. It holds no code. Follow these rules exactly.

## Rules

1. Write the card fresh from the site's own answer. Never copy or convert files from Jackett, Prowlarr, Cardigann or any other project.
2. Use only the keys in `schema/card.schema.json`. Unknown keys fail the check.
3. `id`: lowercase letters, numbers and dashes, the same as the folder name.
4. `addresses`: `https://` only, no `/` at the end, main address first.
5. `pacing`: `gap_ms` 2000 or more, `per_hour` 100 or less, `timeout_ms` 20000, unless the site's own rules say otherwise.
6. Never put an API key, cookie, user name or passkey in the card or the sample. Use `{key}` or `{cookie}`.
7. `title` and one of `link` or `hash` are required. Add `size`, `seeders`, `leechers`, `date` and `info` when the site has them.
8. Keep `maintainers` as the person's GitHub name, which they give you.

## The card

```json
{
  "$schema": "../../schema/card.schema.json",
  "format": 1,
  "id": "example",
  "name": "Example",
  "about": "One short line about what the site has.",
  "languages": ["en"],
  "kinds": ["movie", "tv"],
  "private": false,
  "addresses": ["https://example.org"],
  "sign_in": {"type": "none"},
  "pacing": {"gap_ms": 2000, "per_hour": 100, "timeout_ms": 20000},
  "search": {"path": "/api/search?q={text}&cat={category}"},
  "categories": {"movie": ["1"], "tv": ["2"]},
  "reader": {
    "type": "json",
    "items": "results",
    "fields": {"title": "name", "hash": "info_hash", "size": "size", "seeders": "seeders", "date": "added"}
  },
  "maintainers": ["their-github-name"]
}
```

- `kinds`: any of `movie`, `tv`, `music`, `book`.
- `sign_in.type`: `none`, `key` (fills `{key}`) or `cookie` (fills `{cookie}`). `private: true` needs `key` or `cookie`.
- `search`: `method` `GET` (default) or `POST`; `path` after the host; for POST a JSON `body`; optional `headers`.
- `latest` (optional): same shape as `search`, for the site's newest list without words.
- `categories` (optional): the site's own ids for each kind. They fill `{category}` (first) and `{categories}` (all).

### Slots

`{text}` `{imdb}` (tt0111161) `{imdb_number}` (111161) `{tmdb}` `{tvdb}` `{season}` `{episode}` `{category}` `{categories}` `{key}` `{cookie}` `{page}` `{limit}`. A query pair whose slot is empty is left out. In a POST body, a string that is only a slot sends numbers (season, episode, page, limit, ids, category ids) as numbers, `{categories}` as a list and the rest as text; an empty one removes its key.

### Readers

- `json`: `items` is the path to the list. `*` goes into every entry of a list or object (`data.movies.*.torrents`). In fields, `a.b` goes down and `^name` reads from the entry one list up.
- `rss`: no `items`. Fields name a child without its prefix (`seeders` for `<nyaa:seeders>`), `enclosure@url` for an attribute, `attr:NAME` for `<torznab:attr name="NAME" value="..."/>`.
- `html`: `items` is the CSS selector of one result row. Fields are selectors inside the row; `&` is the row. Add `"attr": "href"` for an attribute. Supported: tag, `#id`, `.class`, `[a]`, `[a=v]`, `[a*=v]`, `[a^=v]`, `[a$=v]`, `:first-child`, `:last-child`, `:nth-child(n)`, space and `>`. Nothing else.

### Field forms

- `"name"`: a path, child or selector.
- `"{^title} ({^year}) {quality}"`: a template. `{x|a=A,b=B}` swaps values and drops the rest.
- `{"from": "...", "attr": "...", "re": "pattern with one (group)", "map": {"from": "to"}}`.

Values are read for you: sizes like `1.4 GiB`, counts like `1,204`, unix or written dates, hashes in hex or base32, and relative links. Do not add patterns for these.

## When you're done

Tell the person to run these, and to fix anything they report before opening the pull request:

```sh
go run ./cmd/cardtry -q "<a well-known title>" sites/<id>
go run ./cmd/cardtry -q "<a well-known title>" -save sites/<id>
go run ./cmd/cardcheck
```

If the site needs a sign-in form, several steps, or a browser to pass a bot check, say that a card can't cover it and suggest **Ask for a site** on GitHub instead.
