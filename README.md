# NEON CITY

Freies 3D-Open-World-Spiel im Jahr 4000. Läuft direkt im Browser, am PC und am Handy, allein oder mit bis zu fünf Spielern.

**Spielen: https://johannesrabauer.github.io/neon-city/**

## Was man machen kann

- Durch drei Viertel laufen, fahren und fliegen: Rostviertel, Stadtzentrum, Goldhügel
- Alle 56 Häuser, 14 Villen und 8 Geschäfte betreten, Häuser und Villen kaufen und Miete kassieren
- Geld verdienen: Pakete, Eilkurier, Taxi, Energiezellen, Autohandel
- Autos kaufen, klauen, reparieren, tunen und lackieren
- Mit 12 Bauteilen eigene Gebäude bauen
- Villen ausrauben und die Beute im Ankauf verkaufen
- Bewohnern Geld geben und die Blöcke im Rostviertel in drei Stufen verbessern
- Der Polizei entkommen oder die Strafe bezahlen
- Haustiere adoptieren

Nichts davon ist Pflicht.

## Steuerung

| | PC | Handy |
|---|---|---|
| Laufen / Fahren | WASD oder Pfeile | Knüppel links |
| Umsehen | Maus | rechts wischen |
| Rennen | Shift | Knüppel ganz nach außen |
| Springen / Steigflug | Leertaste | ⬆ |
| Sinkflug | Shift | ⬇ |
| Benutzen | E | Knopf antippen |
| Ein- und aussteigen | F | Knopf antippen |
| Bauen, Drehen, Farbe, Entfernen | B, R, C, X | 🔨 und Knöpfe |
| Handy, Karte, EMP, Hupe | P, M, Q, H | 📱, Karte, ⚡ |

## Mehrspieler

Ein Spieler eröffnet einen Raum und gibt den Code weiter. Häuser, Bauten, verbesserte Blöcke und geraubte Beute gelten für alle im Raum. Geld, Verkehr, Tiere und Polizei hat jeder Spieler für sich.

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
| `src/world.js` | Stadt und Gebäude |
| `src/actors.js` | Fahrzeuge, Passanten, Tiere, Polizei |
| `src/game.js` | Spielablauf, Interaktion, Bauen |
| `src/net.js` | Mehrspieler |
