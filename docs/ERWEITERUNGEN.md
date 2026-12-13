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

## Bandcamp und YouTube in derselben Detailansicht gegenseitig stoppen (Fehler)

- **Problem:** Startet man in einer Detailansicht erst das YouTube-Video und klickt dann in den Bandcamp-Player
  derselben Ansicht, pausiert YouTube nicht. Umgekehrt hält ein danach gestartetes Video den Bandcamp-Player nicht an.
  Mit einem schwebenden Player und Klick in einer anderen Ansicht klappt es.
- **Ursache:** Bandcamp hat keine API. Die Seite erkennt „Bandcamp spielt“ nur daran, dass das Fenster den Fokus an
  den Bandcamp-iFrame verliert (`blur`, `BandcampBar.noticeFocus`). Nach einem Klick ins YouTube-Video steckt der Fokus
  schon in einem iFrame; der Klick ins Bandcamp verschiebt ihn direkt von iFrame zu iFrame, das Fenster meldet kein
  neues `blur`. Bandcamp wird nie aktiv, also pausiert YouTube nicht, und `stopActive()` findet beim Videostart nichts.
  Das Zurückholen des Fokus gibt es nur beim Verlassen des Bandcamp-Players mit der Maus (`release()`), nicht beim
  YouTube-Player, und `window.focus()` holt ihn nicht in jedem Browser zurück.
- **Lösung A, Maus:** Beim Überfahren eines Bandcamp-Players bzw. beim Verlassen beider Player den Fokus aus dem
  fokussierten iFrame lösen (`blur()` auf das iFrame-Element).
  - Vorteile: klein, ändert nichts am Fokus während man im Player ist.
  - Nachteile: braucht Hover, funktioniert auf Touch-Geräten nicht.
- **Lösung B, Fokus sofort zurückholen (empfohlen):** Gleich nach einem erkannten Klick/Tipp in einen Player (ca.
  100 ms) holt die Seite den Fokus zurück. Dann löst jeder nächste Klick wieder `blur` aus, egal woher man kommt.
  - Vorteile: ersetzt Lösung A, auch für Desktop; ohne Hover, also auch für Touch gedacht; Wiedergabe läuft weiter
    (Fokus hat nichts mit Abspielen zu tun).
  - Nachteile: Tastatursteuerung im Player (z. B. Leertaste) geht nach dem Klick verloren. Android Chrome meldet
    `blur` beim Tipp in einen iFrame, sollte klappen. iOS Safari meldet es nicht verlässlich: dort kann der Tipp ins
    Bandcamp unsichtbar bleiben. Muss auf dem iPhone getestet werden.
- **Ausweichweg für Touch (falls iOS nicht geht):** Startet ein Video, wird jeder geladene Bandcamp-Player angehalten
  bzw. geschlossen, auch ohne erkannten Tipp. YouTube meldet seinen Start sicher (IFrame API), also stoppt Bandcamp
  zumindest in dieser Richtung immer. Nachteil: Bandcamp → YouTube pausieren bleibt auf iOS offen.
- **Voraussetzung:** BandcampDock/BandcampBar und PlayerHost (vorhanden, PR 63). Test: erst YouTube, dann Bandcamp in
  derselben Ansicht, und umgekehrt.
- **Stand:** analysiert 2026-12-13, Jonas will es noch nicht umsetzen.
