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
