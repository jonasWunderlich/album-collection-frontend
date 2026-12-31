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

## Video im eigenen Fenster (Document Picture-in-Picture)

- **Was:** Ein Knopf am schwebenden Player öffnet das Video in einem eigenen kleinen Fenster, das auch über anderen
  Apps und Tabs liegt.
- **Nutzen:** Musik/Video läuft sichtbar weiter, auch wenn man die Seite verlässt.
- **Voraussetzung:** Der schwebende Player (FloatingPlayer, vorhanden). Nur Chrome/Edge und Firefox ab 151, kein Safari,
  kein Handy. Das iframe lädt beim Umzug ins Fenster neu; per YouTube-API an der gleichen Sekunde weiterspielen.
- **Stand:** vorgeschlagen 2026-12-12 als späterer Zusatz zum schwebenden Player.

## Durchschaltbare Kacheln bei geöffneten Details sichtbar machen

- **Was:** Beim Öffnen werden die Details ganz oben im Fenster ausgerichtet (gebaut, siehe PR „Details beim Öffnen
  oben ausrichten“). Dadurch ist die gewählte Kachel und ihre Reihe nicht mehr zu sehen, man sieht also nicht, welche
  Kacheln man von hier aus durchschalten kann.
- **Nutzen:** Orientierung beim Durchschalten der Alben, ohne den Fokus auf die Details zu verlieren.
- **Voraussetzung:** Ausklappbare Album-Details (vorhanden). Offen, Forschungsfrage: Jonas überlegt sich noch eine
  Lösung.
- **Stand:** offen seit 2026-12-12.

## Quelle eines Albums in der Warteschlange von Hand wechseln

- **Was:** Ein Knopf an der Zeile schaltet ein Album zwischen YouTube und Bandcamp um.
- **Nutzen:** Die Wahl geschieht automatisch nach der Abdeckung durch YouTube-Videos (`features/queue/youtube-coverage.ts`).
  Liegt sie daneben, z. B. bei einem falschen Bandcamp-Link, lässt sich das heute nicht ändern.
- **Voraussetzung:** Warteschlange (gebaut) und ein Album, das beide Quellen hat.
- **Stand:** vorgeschlagen 2026-12-31.

## Touch-Ausweichweg, falls iOS den Tipp in den Bandcamp-Player nicht meldet

- **Was:** Startet ein Video, wird jeder geladene Bandcamp-Player angehalten bzw. geschlossen, auch ohne erkannten
  Tipp. YouTube meldet seinen Start sicher (IFrame API), also stoppt Bandcamp zumindest in dieser Richtung immer.
- **Nutzen:** Auf dem iPhone stoppt ein gestartetes Video Bandcamp auch dann, wenn Safari den Tipp nicht meldet.
- **Voraussetzung:** Gegenseitiges Stoppen über das Zurückholen des Fokus (gebaut, siehe PR „Player vereinheitlichen“).
  Nur nötig, wenn der Test auf dem iPhone zeigt, dass der Tipp ins Bandcamp unbemerkt bleibt. Nachteil:
  Bandcamp → YouTube pausieren bleibt auf iOS dann offen.
- **Stand:** vorgemerkt 2026-12-13, abhängig vom iPhone-Test.
