# Making a card

You need Go 1.27 or newer and a site that answers a plain request. About fifteen minutes for a JSON API.

## 1. Look at the site's answer

Find how the site is searched: an API page, an RSS link, or the address a search puts in your browser bar. Open it and look at what comes back.

- JSON → reader `json`
- `<rss>` or `<feed>` → reader `rss`
- a web page → reader `html`; use your browser's **Inspect** on one result row

## 2. Write the card

```sh
mkdir sites/<id>
cp docs/template/card.json sites/<id>/card.json
```

Fill in `id`, `name`, `about`, `languages`, `kinds` and `addresses`. Then:

- **`search.path`**: the search address after the host, with `{text}` where the words go.
- **`reader.items`**: where the list of results sits.
- **`reader.fields`**: where each value sits in one result. `title` and one of `link` or `hash` are required; add the others the site gives.

Editors that read JSON Schema (VS Code does) suggest every key as you type, from the `$schema` line at the top. [How cards work](how-cards-work.md) lists every reader, field and slot.

## 3. Try it

```sh
go run ./cmd/cardtry -q "big buck bunny" sites/<id>
```

It shows the request, the time it took, and the first five results. Fix the card until the titles, sizes and seeders look right.

## 4. Save the test

```sh
go run ./cmd/cardtry -q "big buck bunny" -save sites/<id>
go run ./cmd/cardcheck
```

`-save` keeps the answer as `sample.*` and writes `expected.json`. Open the sample and make sure nothing personal is in it. From now on `cardcheck` checks the card against that answer on every pull request, without the network.

## 5. Open the pull request

One site per pull request. The checklist in the template covers the rest.

## Sites with an account

Set `"private": true` and `sign_in.type` to `key` or `cookie`, and use `{key}` or `{cookie}` where it goes in the request. To try it, put the value in `HOLYARRS_CARD_SECRET`; it is never saved or printed. `-save` refuses a signed-in answer: save a page by hand, take out your user name, passkeys and anything else personal, then run `go run ./cmd/cardcheck -write sites/<id>`.

## When the site changes

Run `cardtry` again, fix the fields, and save a fresh sample with `-save`. The pull request shows the old and new `expected.json` side by side.
