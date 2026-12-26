# NEON CITY

Freies 3D-Open-World-Spiel im Jahr 4000. Läuft direkt im Browser, am PC und am Handy, allein oder mit bis zu fünf Spielern.

**Spielen: https://johannesrabauer.github.io/neon-city/**

## Was man machen kann

- **Stadt erkunden:** Rostviertel, Stadtzentrum, Goldhügel, Ocean Drive, Neon-Pier mit Riesenrad, Volt Island und fünf versteckte Inseln, zu Fuß, im Auto, im Boot oder in der Luft
- **Alles geht kaputt:** Häuser, Villen, Hochhäuser, Laternen, Palmen, Autos und sogar das Riesenrad. Gebäude brechen Stück für Stück und stürzen ein, wenn unten zu viel fehlt
- **Schaden hat Folgen:** Schrott und Kettenbonus bringen Geld, dafür kommt die Polizei. Wer verhaftet wird, zahlt Schadenersatz. Dagegen helfen Versicherung, Rammbock und Flucht. Nanobots bauen die Stadt nach einigen Minuten wieder auf
- **35 Missionen** von sechs Figuren, von der ersten Paketlieferung bis zum Finale gegen KRONOS
- **12 Rennstrecken** in je drei Ligen: Auto, Boot, Skyglider und zu Fuß
- **9 Jobs** mit je zehn Rängen: Pakete, Taxi, Eilkurier, Crash-Rausch, Abrissfirma, Notarzt, Feuerwehr, Kopfgeld, Personenschutz
- **9 Reviere** von Banden befreien, endlose Arena-Wellen und zufällige Ereignisse in der Stadt
- **10 Firmen** kaufen und ausbauen, dazu Häuser und Villen mit Mieteinnahmen
- **50 Stufen, 8 Skills, 6 Waffen**, 12 kaufbare Fahrzeuge mit Nitro und Driften
- **Minispiele:** Tanzen, Angeln, Hacken und drei Spielautomaten
- **Sammeln:** 60 Neon-Chips, alle Fische, 24 Erfolge in Bronze, Silber und Gold
- Bauen mit 12 Bauteilen, Villen ausrauben, Bankcoups, der Polizei entkommen, das Rostviertel aufbauen, Tiere streicheln und adoptieren
- Drei Radiosender mit live erzeugter Musik, Sonnenuntergänge, Regen und Nächte voller Neon

Es beginnt leicht und wird mit jeder Stufe schwerer. Nichts davon ist Pflicht.

## Steuerung

| | PC | Handy |
|---|---|---|
| Laufen / Fahren | WASD oder Pfeile | Knüppel links |
| Umsehen | Maus | rechts wischen |
| Rennen / Nitro | Shift | Knüppel ganz nach außen / 🔥 |
| Springen / Driften / Steigflug | Leertaste | ⬆ |
| Sinkflug | C | ⬇ |
| Schießen, Waffe wechseln | Maustaste oder G, V oder 1–6 | 💥, Waffenknopf |
| Benutzen | E | Knopf antippen |
| Ein- und aussteigen | F | Knopf antippen |
| Bauen, Drehen, Farbe, Entfernen | B, R, C, X | 🔨 und Knöpfe |
| Handy, Karte, Radio, EMP, Hupe | P, M, N, Q, H | 📱, Karte, 📻, ⚡ |

Ruckelt es, hilft unter Handy → Hilfe → Grafik eine niedrigere Stufe.

## Mehrspieler

Ein Spieler eröffnet einen Raum und gibt den Code weiter. Häuser, Bauten, verbesserte Blöcke, Zerstörung und geraubte Beute gelten für alle im Raum. Geld, Missionen, Rennen, Gegner, Verkehr, Tiere und Polizei hat jeder Spieler für sich.

Die Spieler sind per WebRTC direkt verbunden und können dabei gegenseitig ihre IP-Adresse sehen. Zum Verbindungsaufbau dient der öffentliche Server von [PeerJS](https://peerjs.com). In manchen Firmen- oder Mobilfunknetzen klappt die direkte Verbindung nicht.

Der Spielstand liegt nur im Browser des Spielers.

## Entwicklung

```sh
npm install
npm run dev
npm test
npm run build
```

Technik: [Three.js](https://threejs.org), PeerJS und Vite. Jeder Push auf `main` wird getestet, gebaut und auf GitHub Pages veröffentlicht.

| Datei | Inhalt |
|---|---|
| `src/logic.js` | Spielregeln, Preise, Prüfung von Netzwerkdaten |
| `src/data.js` | Inhalte: Missionen, Rennen, Waffen, Firmen, Erfolge |
| `src/world.js`, `src/coast.js` | Stadt, Küste und Insel |
| `src/atmos.js` | Himmel, Meer, Licht, Effekte |
| `src/quests.js` | Missionen, Jobs, Rennen, Reviere, Ereignisse |
| `src/combat.js` | Gegner und Waffen |
| `src/break.js` | Zellen, Statik und Wiederaufbau zerstörbarer Bauwerke |
| `src/wreck.js` | Rammen, Trümmer, Explosionen, Schaden und Kosten |
| `src/minigames.js`, `src/music.js` | Minispiele und Radio |
| `src/actors.js` | Fahrzeuge, Passanten, Tiere, Polizei |
| `src/game.js` | Spielablauf, Interaktion, Bauen |
| `src/net.js` | Mehrspieler |
