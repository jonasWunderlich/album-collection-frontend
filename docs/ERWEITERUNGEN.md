# Optionale Erweiterungen (Frontend)

Ideen, die bewusst noch nicht gebaut werden. Jede Erweiterung bekommt eine Überschrift, eine kurze Beschreibung,
was sie bringt, und was sie voraussetzt. Wird eine gebaut, kommt sie hier raus (mit Verweis auf den PR).

## Album-Adresse in der URL

- **Was:** Ein geöffnetes Album steht in der Adresse, z. B. `?album=1979/germs--gi`. Beim Laden der Seite klappt das
  Album direkt auf.
- **Nutzen:** Ein Album lässt sich als Link teilen oder als Lesezeichen speichern; Zurück im Browser schließt die Details.
- **Voraussetzung:** Album-Details per `GET /albums/{year}/{stem}` (vorhanden). Offen: Was passiert, wenn das Album
  nicht in der aktuell gefilterten Wand ist (Panel über der Wand oder Filter passend setzen)?
- **Stand:** vorgeschlagen 2026-12-11, von Jonas als optional eingestuft.

## Bandcamp-Player in den Album-Details

- **Was:** Statt nur auf Bandcamp zu verlinken, spielt ein eingebetteter Bandcamp-Player das Album direkt in den
  Album-Details ab (gleicher Platz wie der YouTube-Player, z. B. als Umschalter „Video / Bandcamp“).
- **Nutzen:** Album anhören, ohne die Seite zu verlassen.
- **Technik:** Bandcamp-Albumseiten selbst lassen sich nicht per iFrame einbinden. Einbettbar ist nur der offizielle
  Player `https://bandcamp.com/EmbeddedPlayer/album=<ID>/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=true/transparent=true/`
  (Größen: `size=small` = schmale Leiste ~42 px, `size=large` mit/ohne Cover und Trackliste). Er braucht die
  **numerische Album-ID**, nicht die URL. Die ID steht im HTML der Albumseite (`<meta name="bc-page-properties">`
  → `item_id`, ebenso in `og:video`). Das Frontend kann sie nicht selbst holen (CORS).
- **Voraussetzung:** Die ID muss aus den Daten kommen: Crawler liest sie beim Bandcamp-Crawl aus (neues Feld in der
  SQLite-Schnittstelle), Backend liefert sie in `AlbumDetail` (z. B. `bandcamp.albumId`). Das sind Vertragsänderungen
  in Crawler und Backend. Im Frontend dann: iFrame mit `bypassSecurityTrustResourceUrl`, URL nur aus der ID gebaut.
- **Stand:** erforscht 2026-12-12, noch nicht entschieden.
