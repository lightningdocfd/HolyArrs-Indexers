<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/banner-indexers-light.gif">
    <img src="docs/assets/banner-indexers-dark.gif" alt="HolyArrs Indexers: the sites HolyArrs searches, one small card each" width="100%">
  </picture>
</p>

<p align="center"><a href="https://holyarrs.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-site-dark.png"><img src="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-site-light.png" height="34" alt="HolyArrs.com" /></picture></a>&nbsp;<a href="https://holyarrs.com/roadmap/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-roadmap-dark.png"><img src="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-roadmap-light.png" height="34" alt="Roadmap" /></picture></a>&nbsp;<a href="https://holyarrs.com/whats-new/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-news-dark.png"><img src="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-news-light.png" height="34" alt="What's new" /></picture></a>&nbsp;<a href="https://community.holyarrs.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-community-dark.png"><img src="https://raw.githubusercontent.com/HolyArrs/.github/main/profile/btn-community-light.png" height="34" alt="Community" /></picture></a></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-3b82f6?style=flat-square" alt="Licence: AGPL-3.0"></a>
</p>

<h3 align="center">The sites HolyArrs searches. Each one is a small card, with no code in it.</h3>

<p align="center"><a href="https://github.com/HolyArrs/HolyArrs">HolyArrs</a> is one self-hosted app for finding, downloading and organising films, shows and music. Site cards tell it where to look.</p>

<p align="center">
  <a href="#sites">The list</a> ·
  <a href="#what">What a card is</a> ·
  <a href="#make">Add a site</a> ·
  <a href="#help">Help</a>
</p>

> [!NOTE]
> HolyArrs checks this list once a day. A card merged here reaches every install within a day, with no app update. The full list, with which sites answer right now, is on [holyarrs.com/add-ons/indexers](https://holyarrs.com/add-ons/indexers/).

<a id="sites"></a>
## 🗂️ Sites

| Site | What's on it | For | Account | Reader |
|---|---|---|---|---|
| [ACG.RIP](sites/acgrip/card.json) | Anime, music and games from Chinese and Japanese groups. | Movies, Shows | Open | `rss` |
| [EZTV](sites/eztv/card.json) | TV episodes, found by the show's IMDb id. | Shows | Open | `json` |
| [Internet Archive](sites/internetarchive/card.json) | Public domain and freely shared films, shows and music from archive.org. | Movies, Shows, Music | Open | `json` |
| [Knaben](sites/knaben/card.json) | Searches many public torrent sites at once and answers with one list. | Movies, Shows, Music | Open | `json` |
| [Mikan](sites/mikan/card.json) | Anime releases from Chinese subtitle groups, by season. | Movies, Shows | Open | `rss` |
| [Nyaa](sites/nyaa/card.json) | The largest public tracker for anime, in many languages. | Movies, Shows | Open | `rss` |
| [SubsPlease](sites/subsplease/card.json) | New anime episodes with English subtitles, usually within hours of airing. | Shows | Open | `json` |
| [TorrentsCSV](sites/torrentscsv/card.json) | An open database of torrents that anyone can search or download. | Movies, Shows, Music | Open | `json` |
| [YTS](sites/yts/card.json) | Small, good-quality movie encodes, searchable by name or IMDb id. | Movies | Open | `json` |

Want one that isn't here? [Ask for a site](https://github.com/HolyArrs/HolyArrs-Indexers/issues/new?template=request-a-site.yml), or add it yourself.

<a id="what"></a>
## 🧩 What a card is

A card is one small `.json` file, up to 32 KB, that says three things about a site:

- **where it is**: its address, and mirrors to try if the first one fails
- **how to ask it**: the search address or request, with slots such as `{text}` and `{imdb}` that HolyArrs fills in
- **where each value sits** in the answer: title, link, size, seeders, date

There is no code in it. HolyArrs has three readers built in, one for each shape sites answer in:

| Reader | For |
|---|---|
| `json` | JSON APIs |
| `rss` | RSS, Torznab and Newznab feeds |
| `html` | result pages |

HolyArrs checks each card once when it starts and prepares it, so a search only has to walk the site's answer: reading a full page of results takes a few milliseconds. Cards are gentle with sites by design: each one sets the least time between calls and the most calls an hour, and HolyArrs keeps to them.

Every card ships with one real answer from its site and the results it must give. The check on every pull request reads that answer again, offline, so a change that breaks a card shows before it's merged.

The full list of readers, fields and slots is in [How cards work](docs/how-cards-work.md), and the file format in [schema/card.schema.json](schema/card.schema.json).

<a id="make"></a>
## 🛠️ Add a site

You need [Go](https://go.dev/dl/) 1.27 or newer, and about fifteen minutes for a site with an API.

1. Fork this repo.
2. Copy [docs/template/card.json](docs/template/card.json) to `sites/<id>/card.json` and fill it in. Editors that read JSON Schema suggest every key as you type.
3. Try it on the real site:
   ```sh
   go run ./cmd/cardtry -q "big buck bunny" sites/<id>
   ```
4. When the results look right, save the answer as the card's test and check it:
   ```sh
   go run ./cmd/cardtry -q "big buck bunny" -save sites/<id>
   go run ./cmd/cardcheck
   ```
5. Open one pull request for the site. The template has a short checklist.

With a coding assistant? Give it [docs/for-ai-assistants.md](docs/for-ai-assistants.md) and the site's address. It has every rule the card must follow. Run `cardtry` and `cardcheck` yourself before you open the pull request.

<p align="center"><a href=".github/CONTRIBUTING.md"><img src="https://img.shields.io/badge/step%20by%20step-adding%20a%20site-3b82f6?style=for-the-badge" alt="Adding a site, step by step"></a>&nbsp;<a href="docs/how-cards-work.md"><img src="https://img.shields.io/badge/reference-how%20cards%20work-3b82f6?style=for-the-badge" alt="How cards work"></a></p>

> [!TIP]
> **Questions about cards?** Ask us here.
>
> | | |
> |:---:|---|
> | <a href="https://community.holyarrs.com/c/help/6"><img src="https://img.shields.io/badge/community-ask-3b82f6?style=flat-square&logo=discourse&logoColor=white" alt="HolyArrs Community"></a> | Ask on the [HolyArrs Community](https://community.holyarrs.com/c/help/6) |
> | <a href="https://discord.com/invite/mthsvesKpC"><img src="https://img.shields.io/badge/discord-join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord"></a> | Quick chat on [Discord](https://discord.com/invite/mthsvesKpC) |
> | <a href="https://reddit.com/r/HolyArrs"><img src="https://img.shields.io/badge/r%2FHolyArrs-join-ff4500?style=flat-square&logo=reddit&logoColor=white" alt="r/HolyArrs"></a> | Follow along on [r/HolyArrs](https://reddit.com/r/HolyArrs) |

### What a card can't do

Sites that need a sign-in form, several steps to sign in, or a browser to get past a bot check need code inside HolyArrs. Ask for them with [Ask for a site](https://github.com/HolyArrs/HolyArrs-Indexers/issues/new?template=request-a-site.yml) and say so.

<a id="help"></a>
## 🆘 Help

- Questions: [Community Help](https://community.holyarrs.com/c/help/6). Ideas: [Feature ideas](https://community.holyarrs.com/c/feature-ideas/10).
- A site that finds nothing or fails: [report a site](https://github.com/HolyArrs/HolyArrs-Indexers/issues/new?template=report-a-site.yml).
- HolyArrs itself: [the main repo](https://github.com/HolyArrs/HolyArrs/issues).

<details>
<summary><b>What's in here</b></summary>

```
sites/<id>/         one folder per site: card.json, one saved answer
                    (sample.json, .xml or .html) and expected.json
schema/             card.schema.json, the file format
card/               loads and checks cards and builds their requests
readers/            the json, rss and html readers
cmd/cardcheck       checks every card offline (runs on every pull request)
cmd/cardtry         tries a card on the real site and saves its answer
cmd/bundle          writes all cards to dist/cards.json
cmd/sign            signs that list, the file HolyArrs downloads
website/            the page at holyarrs.com/add-ons/indexers
docs/               how cards work, making a card, the guide for AI
                    assistants, the template and the cover
.github/            the guide for adding a site, the forms and the check
```

</details>

## Licence

[AGPL-3.0](LICENSE), same as HolyArrs. Each card keeps its maintainers' names.
