<div align="center">

# 🪩 Album Collection Frontend

**A browsable, filterable, map-enabled wall of more than 50,000 records.**

The Angular frontend of a personal music collection: every album, artist, label, genre, style, city and country is
linked to everything else, and any combination of them is one URL away.

[![CI](https://github.com/jonasWunderlich/album-collection-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/jonasWunderlich/album-collection-frontend/actions/workflows/ci.yml)
![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)
![MapLibre](https://img.shields.io/badge/MapLibre_GL-5-396CB2?logo=maplibre&logoColor=white)
![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)
![Quarkus backend](https://img.shields.io/badge/backend-Quarkus-4695EB?logo=quarkus&logoColor=white)

<img src="docs/screenshots/globe.png" alt="The complete collection on a rotatable globe, with decade histogram, top genres, styles, artists and labels" width="900">

<sub>53,406 albums · 22,469 artists · 14,782 labels · 177 countries · 2,541 cities · 1920–2026</sub>

</div>

---

## What it is

The collection started as a static website, pre-rendered by a Python crawler: one HTML page per year, decade and
curated list. It worked, but it could only show the views someone had thought of in advance.

This app turns the same data into a **single dynamic wall**. Every piece of metadata is a link, every link is a
filter, and filters stack. "Noise records from Osaka, released in the 90s, that I rated 7 or higher" is not a page that
exists anywhere, it is just a URL:

```
/?city=Osaka%2C%20Japan&style=Noise&decade=1990&ratingMin=7
```

Whatever filter comes first gets an **info box** above the wall: a description carousel, links to Wikipedia,
Discogs and MusicBrainz, rankings of related artists and labels, and a map.

## Highlights

|                                    |                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 🔗 **The URL is the state**        | Every filter, its order and the sorting live in the query string. Deep links, back/forward and sharing work out of the box.                                                                                                    |
| 🧲 **Drag & drop filter bar**      | All filters are chips behind one `FILTER` label. Reorder them by dragging (also across wrapped rows on phones); the first one owns the info box.                                                                               |
| 🔍 **Search that becomes filters** | Type "hop" and pick _Style · Trip Hop_: the search turns into a filter chip, replacing an existing filter of the same kind in place.                                                                                           |
| 🗂️ **Info boxes for everything**   | Artist, label, genre, style, city, country, year and decade, each with its own summary, histogram, rankings and links.                                                                                                         |
| 🌍 **Maps and a globe**            | MapLibre GL maps in every box: venues of a city, country outlines, artist origins, and a rotatable globe (or flat map) of the whole collection.                                                                                |
| ⚡ **Feels instant**               | TanStack Query cache, prefetching three screens ahead, scroll position restored on back, no duplicate requests.                                                                                                                |
| 🎨 **Covers before they load**     | Each album carries a ~24-byte ThumbHash; tiles show a blurred preview immediately and fade the real cover in.                                                                                                                  |
| ♾️ **Infinite scroll**             | Server-side pagination via `IntersectionObserver`, `content-visibility` on tiles, error states with "try again".                                                                                                               |
| 🔑 **Share-link login**            | A link with a key logs the recipient in without typing the password.                                                                                                                                                           |
| 📖 **Album details**               | A click on a tile folds out the album's details in the next grid row: all infos as filter links, the YouTube video, links to Discogs, Rate Your Music, Spotify and Apple Music. `←` `→` step through the albums, `Esc` closes. |
| 🎧 **Queue and saved albums**      | Save an album or put it in the queue, on the tile or in its details. The queue has its own player at the bottom left: all YouTube videos of an album when they cover it, else Bandcamp. Kept in this browser (`localStorage`). |
| ⌨️ **Keyboard shortcuts**          | `I` album infos, `L` list view, `B` info boxes on/off, remembered in cookies.                                                                                                                                                  |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/filter-bar.png" alt="Filter bar with sort chip, genre, year with arrows, rating and a flag filter"><br><sub><b>Filter bar</b> · sort, draggable content filters, year with ←/→, rating, flags</sub></td>
    <td width="50%"><img src="docs/screenshots/search-suggestions.png" alt="Search suggestions for 'hop': genre, style, label, artist"><br><sub><b>Search suggestions</b> · typed text becomes a filter</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/city-venues.png" alt="City info box for New York with a map of its venues"><br><sub><b>City box</b> · venues on the map, scene, typical styles, top artists and labels</sub></td>
    <td><img src="docs/screenshots/thumbhash.png" alt="Album wall showing blurred ThumbHash previews while covers load"><br><sub><b>ThumbHash previews</b> · colour before the cover arrives</sub></td>
  </tr>
</table>

<sub>Screenshots partly use mock data.</sub>

## Architecture

Three projects work together. A Python crawler collects and enriches the metadata, a Quarkus backend serves it
(and ships this frontend inside a native executable), and this Angular app is the face of it all.

```mermaid
flowchart LR
  subgraph Crawler["🐍 music_crawler (Python)"]
    C1[Discogs / MusicBrainz /<br>Wikipedia / Wikidata] --> C2[metadata JSON<br>+ covers + ThumbHash]
  end

  subgraph Backend["☕ Quarkus backend"]
    B1[REST API<br>/albums /albumArtist /publisher<br>/genre /style /city /country<br>/year /decade /world]
    B2[OpenAPI spec]
  end

  subgraph Frontend["🅰️ This app (Angular 22)"]
    F1[Swagger client<br>src/app/api]
    F2[TanStack Query cache]
    F3[Album wall · filter bar · info boxes · maps]
  end

  C2 --> B1
  B1 --> B2
  B2 -. npm run api:generate .-> F1
  F1 --> F2 --> F3
  F1 -- HTTP / JSON --> B1
  OFM[(OpenFreeMap tiles)] --> F3
```

### Data flow of one filter change

```mermaid
sequenceDiagram
  actor U as User
  participant R as Router (URL)
  participant F as AlbumFilterService
  participant Q as TanStack Query
  participant API as Quarkus API

  U->>R: clicks "Noise" on a tile
  R->>F: NavigationEnd → parse query params
  F->>Q: filter signal → query key ['albums', filter]
  alt cached and fresh (< 5 min)
    Q-->>U: wall renders from cache, no request
  else not cached
    Q->>API: GET /albums?style=Noise&page=0
    API-->>Q: paged albums
    Q-->>U: wall renders, info box loads in parallel
  end
  U->>U: scrolls
  Q->>API: next page, 3 screens before the end
  U->>R: presses back
  R-->>U: previous filter from cache, scroll position restored
```

### Filter logic

The URL is the only source of truth. Pure functions turn query params into a typed filter and back, so the order
of the params is the order in which filters were added.

```mermaid
flowchart TD
  A[Link clicked] --> B{Where is the link?}
  B -- album tile / map / info box --> C[add: keep filters,<br>replace same kind]
  B -- menu --> D[menu: only this filter,<br>sorted by year]
  B -- home --> E[home: no filters,<br>last played first]
  C & D & E --> URL[(Query string)]
  S[Search suggestion picked] --> C
  G[Chip dragged] --> URL
  URL --> P[parseFilter]
  P --> W[Album wall]
  P --> X{First content filter?}
  X -- artist / label --> E1[Entity box]
  X -- genre / style / city / country --> E2[Category box + map]
  X -- year / decade --> E3[Period box]
  X -- none --> E4[World summary + globe]
```

Link behaviour lives in one table (`features/filter/link-behavior.ts`), so changing what a map click does is a
one-word edit.

## Under the hood

Small surface, quite a lot going on underneath:

- **Angular 22 without zone.js**: standalone components, signals and `linkedSignal`, OnPush everywhere,
  `@defer` for the info boxes so the initial bundle stays under 500 kB.
- **One cache for all server data**: `@tanstack/angular-query` wraps every Swagger client call
  (`shared/query.ts`), with infinite queries for the wall and a shared `loadState()` for loading and error UI.
- **Maps without API keys**: MapLibre GL with OpenFreeMap tiles; country outlines from `world-atlas` TopoJSON,
  because backend bounds only span the cities that have coordinates.
- **Smooth layout changes**: info boxes glide between heights (ResizeObserver + Web Animations), a thin loading bar
  shows while a box fetches, lists collapse to "+N mehr".
- **2D drag & drop** of filter chips with drop-target preview, written without a drag library.
- **One popup helper** (`shared/popover.ts`) for outside click, Escape and focus return across all menus.
- **Design tokens**: every colour is a custom property in `src/styles.scss`, chip styling lives in one file
  (`src/_chips.scss`).

### Project structure

```
src/app
├── api/          generated Swagger client (npm run api:generate)
├── features/
│   ├── album-wall/   wall, tiles, covers, list view, view controls
│   ├── filter/       filter bar, chips, period picker, search suggestions, URL ↔ filter
│   ├── summary/      info boxes: entity, category, period, world
│   ├── nav/          header and main menu
│   ├── player/       players of the album details: YouTube, Bandcamp
│   ├── queue/        saved albums, queue and its player
│   └── password/     login dialog, share-link key
├── shared/       query cache, cookies, popover, thumbhash, country shapes, …
└── ui/           maps, loading bar, smooth height, carousel, error state, …
```

### Tech stack

| Area      | Tools                                                                |
| --------- | -------------------------------------------------------------------- |
| Framework | Angular 22 (standalone, signals, zoneless), RxJS                     |
| Data      | Swagger client from openapi-generator, TanStack Query                |
| Maps      | MapLibre GL, OpenFreeMap, topojson-client, world-atlas               |
| Images    | ThumbHash                                                            |
| Quality   | Vitest + jsdom, ESLint (angular-eslint), Prettier, GitHub Actions CI |

## Development

```bash
npm ci
npm start        # dev server on http://localhost:4200, talks to the backend on http://localhost:8080
npm test         # unit tests (Vitest)
npm run build    # production build (uses src/environments/environment.ts)
npm run lint     # ESLint
npm run format:check
```

CI runs format check, lint, tests and the production build on every pull request and push to `main`.

`src/password.config.ts` is not committed. If it is missing, `npm start`, `npm test` and `npm run build`
create a placeholder with a random password so the project still compiles.

### Backend API

All requests go through the Swagger client in `src/app/api`, generated by openapi-generator from the
backend's OpenAPI spec. The contract is `docs/API-VERTRAG.md` in the backend repo (currently version 3, backend
reads `music.db`); a copy of the spec lives there as `docs/openapi.json`.

```bash
# in the backend (../Quarkus): mvn package   (writes target/generated-docs/openapi.json)
npm run api:generate             # regenerates src/app/api (npm start runs it first)
```

Generator options are in `openapi-generator.json`: every endpoint takes one object
(`albumsGet({ genre, page, size })`), so a new backend parameter can't shift the others.

The backend URL comes from `src/environments/environment.ts` (production) and
`environment.development.ts` (`ng serve`) and is passed to the client with `provideApi` in `app.config.ts`.

### Local frontend against the server backend

```bash
npm run start:server             # dev server, API and /cover come from the backend on the server
HSS_BACKEND_URL=https://… npm run start:server   # another server
npm run api:generate:server      # optional: types from the server's /q/openapi instead of ../Quarkus
```

`start:server` uses the `server` configuration (`environment.server.ts`, `apiBasePath: ''`) and
`proxy.server.mjs`. The proxy forwards every API path (read from `src/app/api/api/*.service.ts`), `/cover` and
`/q` to `HSS_BACKEND_URL` (default: the production server), so relative cover URLs work as on the server. It
does not regenerate the API client, so no local backend is needed.
Every endpoint has a typed model in the spec; `src/app/shared/entry-types.ts` only re-exports them and adds
`Category` (genre, style, country and city in one box).

### Share link

`npm run share-link -- https://<your-site>/` prints a link like `https://<your-site>/?key=<hash>` that logs the
recipient in without typing the password. The key is the SHA-256 hash of the password, so the password itself is not
in the link. On opening, the app stores the same cookie as a normal login and removes `key` from the address bar
(other parameters such as filters stay). Changing the password invalidates all shared links.

## Connected projects

| Project                                                                                 | Role                                                                   |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [music_crawler](https://github.com/jonasWunderlich/music_crawler)                       | Python: metadata retrieval and processing                              |
| [album-collection-backend](https://github.com/jonasWunderlich/album-collection-backend) | Quarkus: REST API, ships data and this frontend in a native executable |

## Project history

The project started as a complete rewrite of the static site generated by the Python crawler. It keeps the
original look and feel and all of its features, and adds what a static site cannot do: combining filters freely,
loading only what is on screen, and connecting records through their metadata.

The static version relied heavily on AI code generation, which made it increasingly hard to refactor as it grew.
The Quarkus backend and this frontend adapt many ideas from that prototype, but the codebase was written primarily
by hand, taking ideas from AI prototypes.

## Roadmap

- Search suggestions with counts from a backend `/suggest` endpoint
- Sort by year, month and day of release; more sort options such as popularity
- Grouping by rating, genre, style, country, city
- Personal reviews in the grid
- Custom collections: import curated, custom-sorted album lists
- Monthly and all-time recommendations
- Album details page: track list, reviews, credits, related and similar artists, high-resolution artwork
- Richer artist and label pages: related and similar artists, all releases
- Public and private mode: re-rendered images in public mode, original artwork after login
- User features: bookmark records
