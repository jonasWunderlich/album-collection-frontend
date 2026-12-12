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

## Details beim Öffnen sauber fokussieren

- **Was:** Nach dem Klick auf eine Kachel werden die aufgeklappten Details sauber in den Blick gerückt. Vorläufige
  Lösung: die Details beim Öffnen ganz oben im Viewport ausrichten. Die angeklickte Kachel ist dann nicht mehr zu sehen.
- **Nutzen:** Die Details sind nach dem Klick sofort vollständig sichtbar, ohne selbst zu scrollen.
- **Voraussetzung:** Ausklappbare Album-Details (vorhanden). Offen: eine bessere Lösung, bei der die gewählte Kachel
  sichtbar bleibt; Jonas überlegt sich noch etwas.
- **Stand:** gewünscht 2026-12-12 als Verbesserung, noch nicht gebaut.
