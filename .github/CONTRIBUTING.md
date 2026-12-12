# Adding a site

A pull request adds or fixes one site: the folder `sites/<id>/`, which holds three files.

| File | What it is |
|---|---|
| `card.json` | The card: where the site is, how to search it, and where each value sits in its answer. |
| `sample.json`, `sample.xml` or `sample.html` | One real answer from the site, saved by `cardtry`. |
| `expected.json` | What the reader must find in that answer. `cardtry -save` and `cardcheck -write` write it. |

Start from [docs/template/card.json](../docs/template/card.json) and follow [docs/making-a-card.md](../docs/making-a-card.md). You need Go 1.27 or newer, and nothing else.

```sh
go run ./cmd/cardtry -q "big buck bunny" sites/<id>          # try it on the real site
go run ./cmd/cardtry -q "big buck bunny" -save sites/<id>    # keep the answer as the test
go run ./cmd/cardcheck                                        # check every card, offline
```

Before you open it, check:

- `id` is lowercase letters, numbers and dashes, and matches the folder.
- The card is 32 KB or less. The saved answer is a real one with results, and has nothing personal in it: no user name, no passkey in links, no cookies.
- Pacing: `gap_ms` of 2000 or more for public sites unless the site says otherwise.
- The site allows searching by programs like HolyArrs.
- The card is written fresh for this repo, not copied or converted from another project's site files.
- `go run ./cmd/cardcheck` passes. The same check runs on your pull request.

A fix to a card that broke is a new pull request with a fresh sample from the same `cardtry -save` command.

## With an AI assistant

Give it [docs/for-ai-assistants.md](../docs/for-ai-assistants.md) and the site's address. It writes the card; you run `cardtry` and `cardcheck` yourself and read the card through before you open the pull request. Tick the box in the pull request so reviewers know.

## What a card can't do

Cards cover sites that answer a plain request: JSON APIs, RSS and Torznab feeds, and HTML result pages, open or with an API key or cookie. Sites that need a sign-in form, several steps, or a browser to pass a bot check need code in HolyArrs itself. Ask for those with **Ask for a site** and say so.
