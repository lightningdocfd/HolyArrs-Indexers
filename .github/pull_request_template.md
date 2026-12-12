## What this changes

<!-- One line: "Adds <site>", "Fixes <site>: <what broke>", or what else it does. -->

## Checklist

- [ ] One site per pull request, in `sites/<id>/`, and the folder name matches `id`.
- [ ] `go run ./cmd/cardtry -q "<words>" -save sites/<id>` found real results, and the saved answer has nothing personal in it.
- [ ] `go run ./cmd/cardcheck` passes.
- [ ] Pacing is gentle: no faster than the site's own rules allow.
- [ ] The site allows searching by programs like HolyArrs.
- [ ] The card is written fresh for this repo, not copied or converted from another project's files.
- [ ] I'm listed in `maintainers` and will look after this card.

## Made with an AI assistant?

- [ ] Yes. I gave it [docs/for-ai-assistants.md](../docs/for-ai-assistants.md), ran `cardtry` and `cardcheck` myself, and read the card through.
