// Inhalte und Fortschritt: alles, was es in der Stadt zu tun gibt. Reine Daten, damit Tests sie prüfen können.


export const MAX_LEVEL = 50;
export const xpFor = l => Math.round(60 + 40 * l ** 1.5); // XP von Stufe l bis l+1
export function levelOf(xp) { let l = 1; while (l < MAX_LEVEL && xp >= xpFor(l)) xp -= xpFor(l++); return { l, xp, need: xpFor(l) }; }

export const SKILLS = {
  hp:    { name: 'Ausdauer', icon: '❤️', desc: '+20 Leben pro Rang' },
  speed: { name: 'Sprinter', icon: '👟', desc: '+5 % Lauftempo pro Rang' },
  nitro: { name: 'Nitro', icon: '🔥', desc: '+20 % Nitro pro Rang' },
  power: { name: 'Kampfkraft', icon: '💥', desc: '+12 % Schaden pro Rang' },
  thief: { name: 'Langfinger', icon: '🧤', desc: 'Schneller knacken, mehr Platz, weniger Alarm' },
  biz:   { name: 'Geschäftssinn', icon: '📈', desc: '+10 % Einnahmen aus Miete und Firmen' },
  pay:   { name: 'Verhandeln', icon: '🤝', desc: '+8 % Lohn für Jobs und Missionen' },
  calm:  { name: 'Schatten', icon: '🌙', desc: 'Die Polizei verliert dich 15 % schneller' },
};
export const WEAPONS = {
  bat:     { name: 'Neonschläger', icon: '🏏', price: 0,     lvl: 1,  dmg: 26, rate: 2.2, range: 3 },
  blaster: { name: 'Blaster',      icon: '🔫', price: 350,   lvl: 2,  dmg: 14, rate: 3.6, range: 38, speed: 62, color: 0x19f0ff },
  smg:     { name: 'Pulsar',       icon: '⚡', price: 2600,  lvl: 7,  dmg: 9,  rate: 9.5, range: 34, speed: 70, spread: .06, color: 0xff3df2 },
  shot:    { name: 'Streuer',      icon: '💠', price: 5200,  lvl: 12, dmg: 12, rate: 1.3, range: 20, speed: 58, spread: .2, n: 8, color: 0xffd84d },
  laser:   { name: 'Prisma',       icon: '🌈', price: 14000, lvl: 19, dmg: 46, rate: 1.7, range: 75, speed: 150, pierce: true, color: 0x37ff9f },
  boom:    { name: 'Wummer',       icon: '🚀', price: 26000, lvl: 27, dmg: 95, rate: .8,  range: 60, speed: 34, boom: 6.5, color: 0xff7a1f },
};
export const upgradeCost = (k, l) => Math.round((WEAPONS[k].price * .5 + 300) * l);
export const ENEMIES = {
  grunt:  { name: 'Schläger',    hp: 42,  dmg: 8,  sp: 5.2, range: 1.9, rate: 1.1, xp: 14, cash: 18, shirt: 0xff2f8f },
  gunner: { name: 'Schütze',     hp: 34,  dmg: 7,  sp: 4,   range: 21,  rate: .8,  xp: 18, cash: 24, shirt: 0x9b2fff, shoot: 24 },
  heavy:  { name: 'Brocken',     hp: 150, dmg: 20, sp: 3.4, range: 2.4, rate: .7,  xp: 45, cash: 60, shirt: 0xff7a1f, size: 1.35 },
  drone:  { name: 'Drohne',      hp: 28,  dmg: 6,  sp: 8,   range: 17,  rate: 1,   xp: 20, cash: 26, shoot: 28, fly: true },
  ninja:  { name: 'Phantom',     hp: 60,  dmg: 13, sp: 8.4, range: 1.9, rate: 1.7, xp: 34, cash: 40, shirt: 0x15152a },
  boss:   { name: 'Boss',        hp: 620, dmg: 16, sp: 4.2, range: 24,  rate: 1.3, xp: 260, cash: 600, shirt: 0xffd84d, size: 2.1, shoot: 26, boss: true },
};
export const enemyScale = tier => ({ hp: 1 + (tier - 1) * .3, dmg: 1 + (tier - 1) * .075, pay: 1 + (tier - 1) * .3 });

const N = (i, j) => [(i - 4.5) * 50, (j - 2.5) * 50]; // Kreuzung im Straßenraster
export const PLACES = {
  start: [0, 136], beach: [30, 166], beachw: [-150, 165], beache: [170, 165], pier: [75, 252], pierin: [75, 200], bridge: [-25, 235], island: [-25, 300], court: [-25, 368], arena: [40, 340], stunt: [-88, 325], harbor: [-105, 392], light: [62, 404],
  marina: [-109, 200], rostpark: [-150, -6], goldpark: [146, 6], rostn: [-199, -49], rosts: [-99, 101], north: [0, -138], west: [-238, 0], east: [238, 0], nw: [-238, -138], ne: [238, -138], isle1: [211, 301], isle2: [-279, 31], isle3: [-195, 340], isle4: [130, -187], plaza: [0, 15],
};
export const STATIONS = [['Stadtmitte', 0, 15], ['Ocean Drive', 0, 136], ['Rostviertel', -150, -32.4], ['Goldhügel', 150, -32.4], ['Neon-Pier', 75, 192], ['Volt Island', -25, 296]];

export const CONTACTS = {
  mira:  { name: 'Mira', icon: '📦', at: [8, 3], shirt: 0xffc400, lvl: 1, about: 'Kurierin mit großen Plänen' },
  elif:  { name: 'Oma Elif', icon: '🧡', at: [-97.5, 4], shirt: 0xff8a5c, lvl: 2, about: 'Das Herz des Rostviertels' },
  vex:   { name: 'DJ Vex', icon: '🎧', at: [55, 66.4], shirt: 0xff3df2, lvl: 4, about: 'Clubchef und Rennfahrer' },
  quark: { name: 'Prof. Quark', icon: '🧪', at: [-12, 296], shirt: 0xffffff, lvl: 8, about: 'Genie auf Volt Island' },
  katze: { name: 'Die Katze', icon: '🐈‍⬛', at: [150, 6], shirt: 0x15152a, lvl: 12, about: 'Meisterdiebin vom Goldhügel' },
  nova:  { name: 'Kommissarin Nova', icon: '🛡️', at: [6, -82.4], shirt: 0x2a6bff, lvl: 18, about: 'Will das Syndikat stoppen' },
};
// Schritte: say, go, kill (Wellen), get (einsammeln), steal, lose (abhängen), hold (überleben), chase (Fahrzeug stoppen), hack, race.
const M = (t, tier, pay, s, o) => ({ t, tier, pay, xp: 90 + tier * tier * 26 + tier * 60, s, ...o });
export const MISSIONS = {
  mira: [
    M('Neu in der Stadt', 1, 300, [{ say: 'Hi! Ich bin Mira. Bring dieses Paket zur Klinik, dann reden wir weiter.' }, { go: 'shop:clinic', t: 'Bring das Paket zur KLINIK' }, { say: 'Super! Hol dir unterwegs einen Burger, der heilt dich.' }, { go: 'shop:burger', t: 'Schau beim HYPERBURGER vorbei' }]),
    M('Zustellung mit Aussicht', 1, 450, [{ say: 'Fünf Pakete sind am Strand aus dem Laster gefallen. Sammelst du sie ein?' }, { get: 5, at: 'beach', r: 16, t: 'Sammle die Pakete am Strand' }, { go: 'pierin', t: 'Bring sie zum Neon-Pier', time: 60 }]),
    M('Der gestohlene Van', 2, 700, [{ say: 'Die Neon-Rowdys haben unseren Van geklaut. Hol ihn zurück!' }, { kill: 'rostpark', w: [['grunt', 2]], t: 'Vertreibe die Rowdys im Park' }, { steal: 'van', at: 'rostpark', t: 'Steig in den Van' }, { go: 'shop:courier', veh: 1, t: 'Bring den Van zur JOB-ZENTRALE' }]),
    M('Express nach Volt Island', 3, 1100, [{ say: 'Medikamente für die Insel. Über die Brücke, und zwar schnell!' }, { go: 'island', t: 'Über die Brücke nach Volt Island', time: 75 }, { go: 'light', t: 'Zum Leuchtturm', time: 40 }]),
    M('Überfall auf die Zentrale', 5, 2200, [{ say: 'Sie greifen uns an! Halte die Straße vor der Zentrale!' }, { kill: 'shop:courier', w: [['grunt', 4], ['grunt', 3, 'gunner', 2], ['heavy', 1, 'gunner', 2]], t: 'Verteidige die JOB-ZENTRALE' }, { chase: 'sport', hp: 260, t: 'Stoppe den Anführer in seinem Neon GT' }]),
    M('Miras großer Traum', 8, 5000, [{ say: 'Ein letzter Auftrag: Drei Lieferungen, eine Uhr, keine Fehler.' }, { go: 'nw', t: 'Lieferung 1: Nordwestküste', time: 70 }, { go: 'ne', t: 'Lieferung 2: Nordostküste', time: 60 }, { go: 'pier', t: 'Lieferung 3: Spitze des Piers', time: 70 }, { kill: 'pier', w: [['ninja', 3], ['gunner', 4], ['boss', 1]], t: 'Ein Hinterhalt! Besiege sie' }, { say: 'Wir haben es geschafft. Die halbe Firma gehört dir, wenn du willst.' }]),
  ],
  elif: [
    M('Suppe für alle', 1, 250, [{ say: 'Kind, hilf einer alten Frau. Hol Zutaten vom NOVA MARKT.' }, { go: 'shop:market', t: 'Hol Zutaten beim NOVA MARKT' }, { go: 'rosts', t: 'Bring sie ins südliche Rostviertel' }, { go: 'rostn', t: 'Und eine Portion in den Norden' }]),
    M('Saubere Straßen', 1, 400, [{ say: 'Überall liegt Elektroschrott. Räumen wir auf!' }, { get: 8, at: 'rostpark', r: 14, t: 'Sammle Schrott im Park' }, { go: 'shop:workshop', t: 'Bring ihn zur WERKSTATT' }]),
    M('Nicht mit uns', 3, 900, [{ say: 'Diese Schläger erpressen unsere Nachbarn. Zeig ihnen, dass das vorbei ist.' }, { kill: 'rostn', w: [['grunt', 3], ['grunt', 2, 'gunner', 1]], t: 'Besiege die Erpresser' }]),
    M('Strom fürs Viertel', 5, 1800, [{ say: 'Im Goldhügel liegen ungenutzte Energiekerne. Im Rostviertel sitzen Kinder im Dunkeln.' }, { get: 6, at: 'goldpark', r: 14, t: 'Sammle Energiekerne im Goldpark' }, { lose: 2, t: 'Häng die Polizei ab' }, { hack: 5, t: 'Schließe das Netz an' }]),
    M('Die lange Nacht', 7, 3200, [{ say: 'Heute Nacht kommen sie alle. Bleib bei uns.' }, { hold: 90, at: 'rosts', w: ['grunt', 'gunner', 'ninja'], t: 'Beschütze das Viertel' }]),
    M('Für die Nachbarschaft', 10, 7500, [{ say: 'Ihr Anführer nennt sich „Rostfaust“. Beenden wir das.' }, { kill: 'rostpark', w: [['grunt', 5, 'gunner', 2], ['heavy', 2, 'ninja', 2], ['boss', 1, 'gunner', 2]], t: 'Besiege Rostfaust und seine Leute' }, { say: 'Du bist jetzt Familie. Komm sonntags zum Essen.' }]),
  ],
  vex: [
    M('Zeig, was du kannst', 2, 600, [{ say: 'Du willst zu meiner Crew? Fahr erst mal ein Rennen.' }, { race: 'sprint', c: 1, t: 'Gewinne den City Sprint' }]),
    M('Verlorene Platten', 3, 900, [{ say: 'Meine Vinylsammlung treibt am Strand. VINYL! Im Jahr 4000!' }, { get: 7, at: 'beache', r: 18, t: 'Rette die Platten am Oststrand' }, { go: 'shop:club', t: 'Bring sie in den CLUB VEX', time: 70 }]),
    M('Heiße Kiste', 5, 1900, [{ say: 'Am Goldpark steht ein Wagen, der eigentlich mir gehört. Eigentlich.' }, { steal: 'sport', at: 'goldpark', stars: 3, t: 'Klau den Neon GT' }, { lose: 0, t: 'Häng die Polizei ab' }, { go: 'shop:club', veh: 1, t: 'Bring ihn zum CLUB VEX' }]),
    M('Rund um die Insel', 7, 3000, [{ say: 'Auf dem Wasser zeigt sich der wahre Fahrer.' }, { race: 'coast', c: 2, t: 'Gewinne das Bootsrennen' }]),
    M('Türsteher gesucht', 9, 4600, [{ say: 'Ungebetene Gäste vor dem Club. Du bist heute Security.' }, { kill: 'shop:club', w: [['grunt', 5], ['ninja', 4], ['heavy', 3], ['gunner', 5, 'drone', 3]], t: 'Räum vor dem Club auf' }]),
    M('König der Nacht', 13, 12000, [{ say: 'Der Neon-Nacht-GP. Schlag alle, und die Straße gehört dir.' }, { race: 'gp', c: 3, t: 'Gewinne den Neon-Nacht-GP' }, { say: 'Unfassbar. Ich widme dir einen Track!' }]),
  ],
  quark: [
    M('Proben im Sand', 4, 1300, [{ say: 'Faszinierend! Quantenkristalle! Einsammeln, bitte. Nicht ablecken.' }, { get: 9, at: 'stunt', r: 24, t: 'Sammle Quantenkristalle' }]),
    M('Fehlfunktion', 5, 2000, [{ say: 'Meine Drohnen haben Gefühle entwickelt. Vor allem Wut.' }, { kill: 'light', w: [['drone', 3], ['drone', 5]], t: 'Schalte die Drohnen ab' }]),
    M('Hoch hinaus', 7, 3200, [{ say: 'Teste meinen Skyglider. Die Bremsen sind … theoretisch.' }, { race: 'rings', c: 1, t: 'Flieg durch die Himmelsringe' }]),
    M('Datendiebstahl', 9, 4800, [{ say: 'Das Syndikat hat meine Pläne. Ich will sie zurück.' }, { kill: 'court', w: [['gunner', 4], ['drone', 4, 'gunner', 2]], t: 'Räum den Vorhof des Turms' }, { hack: 7, t: 'Knacke die Datenbank' }, { go: 'island', t: 'Bring die Pläne zu Quark', time: 45 }]),
    M('Der letzte Test', 12, 8500, [{ say: 'Schwarmintelligenz! Leider im Angriffsmodus.' }, { hold: 120, at: 'stunt', w: ['drone', 'drone', 'ninja'], t: 'Überlebe den Schwarm' }]),
    M('Projekt Titan', 15, 16000, [{ say: 'Nun ja. Ich habe einen Riesenroboter gebaut. Bitte entschuldige.' }, { kill: 'harbor', w: [['drone', 6], ['boss', 1, 'drone', 3]], t: 'Besiege den Titan' }, { say: 'Wissenschaftlich gesehen war das großartig.' }]),
  ],
  katze: [
    M('Samtpfoten', 6, 2600, [{ say: 'Ein kleiner Test: Sei schnell und lass dich nicht erwischen.' }, { hack: 5, t: 'Knacke das Schloss' }, { get: 5, at: 'goldpark', r: 13, t: 'Nimm die Juwelen' }, { lose: 2, t: 'Verschwinde' }]),
    M('Fluchtwagen', 8, 4000, [{ say: 'Der Royal steht an der Ostküste. Er wird bewacht.' }, { kill: 'east', w: [['gunner', 4, 'heavy', 1]], t: 'Schalte die Wachen aus' }, { steal: 'limo', at: 'east', stars: 3, t: 'Nimm den Royal 4000' }, { go: 'west', veh: 1, t: 'Bring ihn quer durch die Stadt', time: 110 }]),
    M('Die Yacht', 10, 6200, [{ say: 'Eine Yacht voller Gold ankert bei der Ostinsel. Nimm ein Boot.' }, { go: 'isle1', t: 'Fahr zur Ostinsel' }, { kill: 'isle1', w: [['ninja', 4]], t: 'Besiege die Wachen' }, { get: 6, at: 'isle1', r: 8, t: 'Nimm das Gold' }, { go: 'marina', t: 'Zurück zum Jachthafen' }]),
    M('Nova Bank', 13, 11000, [{ say: 'Die Bank. Heute. Atme durch.' }, { go: 'shop:bank', t: 'Geh zur NOVA BANK' }, { hack: 8, t: 'Öffne den Tresor' }, { lose: 4, t: 'Häng die Polizei ab' }, { go: 'harbor', t: 'Bring die Beute zum Hafen' }]),
    M('Doppeltes Spiel', 16, 17000, [{ say: 'Jemand hat uns verraten. Er flieht gerade.' }, { chase: 'limo', hp: 900, t: 'Stoppe den Verräter' }, { kill: 'beachw', w: [['ninja', 6], ['heavy', 4], ['boss', 1]], t: 'Besiege seine Leibwache' }]),
    M('Die Krone', 20, 30000, [{ say: 'Das Meisterstück: Die Krone von NEON CITY, im Turm des Syndikats.' }, { kill: 'court', w: [['gunner', 6, 'drone', 4], ['heavy', 4, 'ninja', 4]], t: 'Räum den Vorhof' }, { hack: 10, t: 'Knacke den Kronentresor' }, { lose: 5, t: 'Entkomme der ganzen Stadt' }, { say: 'Behalte sie. Du hast sie dir verdient.' }], { gift: 'crown' }),
  ],
  nova: [
    M('Undercover', 10, 6000, [{ say: 'Ich weiß, wer du bist. Hilf mir, und ich vergesse es.' }, { chase: 'van', hp: 700, t: 'Stoppe den Schmugglervan' }, { get: 7, at: 'harbor', r: 14, t: 'Sichere die Beweise am Hafen' }]),
    M('Razzia', 13, 10000, [{ say: 'Drei Lager, eine Nacht.' }, { kill: 'rosts', w: [['grunt', 6, 'gunner', 3]], t: 'Lager 1: Rostviertel' }, { kill: 'beache', w: [['ninja', 4, 'gunner', 4]], t: 'Lager 2: Oststrand' }, { kill: 'harbor', w: [['heavy', 4, 'drone', 5]], t: 'Lager 3: Hafen' }]),
    M('Blackout', 16, 16000, [{ say: 'Das Syndikat dreht der Stadt den Strom ab. Vier Knoten, wenig Zeit.' }, { go: 'west', t: 'Knoten West', time: 90 }, { hack: 6, t: 'Neustart' }, { go: 'north', t: 'Knoten Nord', time: 80 }, { hack: 7, t: 'Neustart' }, { go: 'east', t: 'Knoten Ost', time: 80 }, { hack: 8, t: 'Neustart' }]),
    M('Sturm auf den Turm', 20, 28000, [{ say: 'Es ist so weit. Ganz NEON CITY steht hinter dir.' }, { kill: 'court', w: [['grunt', 8, 'gunner', 4], ['ninja', 6, 'drone', 4], ['heavy', 6], ['boss', 1, 'drone', 4]], t: 'Stürme den Vorhof' }]),
    M('KRONOS', 25, 60000, [{ say: 'KRONOS selbst. Die Maschine, die das Syndikat lenkt. Beende es.' }, { hack: 10, t: 'Schalte seinen Schild ab' }, { kill: 'court', w: [['boss', 1, 'drone', 6], ['boss', 2], ['boss', 3, 'ninja', 4]], t: 'Besiege KRONOS' }, { say: 'Es ist vorbei. NEON CITY ist frei, und sie gehört allen.' }], { gift: 'halo', finale: true }),
  ],
};
export const MISSION_COUNT = Object.values(MISSIONS).reduce((s, m) => s + m.length, 0);

export const RACES = {
  sprint: { name: 'City Sprint', kind: 'car', lvl: 1, laps: 1, pts: [N(3, 1), N(6, 1), N(6, 4), N(3, 4), N(3, 1)] },
  rust:   { name: 'Rostrunde', kind: 'car', lvl: 2, laps: 2, pts: [N(0, 1), N(3, 1), N(3, 3), N(1, 3), N(1, 5), N(0, 5), N(0, 1)] },
  villa:  { name: 'Villenring', kind: 'car', lvl: 5, laps: 2, pts: [N(6, 0), N(9, 0), N(9, 5), N(7, 5), N(7, 2), N(6, 2), N(6, 0)] },
  ocean:  { name: 'Ocean Drive', kind: 'car', lvl: 3, laps: 2, pts: [N(0, 5), N(9, 5), N(9, 4), N(0, 4), N(0, 5)] },
  volt:   { name: 'Volt-Island-Rallye', kind: 'car', lvl: 9, laps: 1, k: .8, pts: [N(2, 5), N(4, 5), [-25, 200], [-25, 300], [-95, 305], [-95, 365], [-25, 372], [-25, 290], [-25, 140], N(4, 5), N(7, 5), N(7, 3), N(2, 3), N(2, 5)] },
  tour:   { name: 'Grand Tour', kind: 'car', lvl: 13, laps: 2, pts: [N(0, 0), N(9, 0), N(9, 5), N(0, 5), N(0, 0)] },
  gp:     { name: 'Neon-Nacht-GP', kind: 'car', lvl: 18, laps: 3, pts: [N(2, 0), N(5, 0), N(5, 2), N(8, 2), N(8, 5), N(4, 5), N(4, 3), N(1, 3), N(1, 1), N(2, 1), N(2, 0)] },
  coast:  { name: 'Küstenlauf', kind: 'boat', lvl: 6, laps: 1, pts: [[-60, 215], [-180, 235], [-165, 300], [-155, 445], [-20, 450], [110, 440], [120, 330], [128, 262], [102, 279], [48, 279], [20, 225]] },
  wave:   { name: 'Wellenreiter', kind: 'boat', lvl: 14, laps: 2, pts: [[150, 220], [270, 220], [275, 330], [180, 340], [150, 270], [150, 220]] },
  rings:  { name: 'Himmelsringe', kind: 'fly', lvl: 8, laps: 1, pts: [[-25, 300, 12], [-25, 200, 30], [0, 100, 56], [75, 0, 62], [150, -90, 40], [0, -140, 30], [-90, -142, 34], [-160, -60, 45], [-150, 80, 30], [-60, 180, 15]] },
  tower:  { name: 'Turmslalom', kind: 'fly', lvl: 16, laps: 2, k: .82, pts: [[-75, -75, 16], [-25, -75, 20], [-25, -25, 26], [25, -25, 32], [25, -75, 26], [75, -75, 20], [75, 25, 34], [25, 25, 40], [25, 75, 30], [-25, 75, 22], [-25, 25, 28], [-75, 25, 20], [-75, -75, 16]] },
  run:    { name: 'Strandlauf', kind: 'foot', lvl: 1, laps: 1, pts: [[-10, 137], [-60, 165], [-10, 180], [30, 160], [60, 178], [75, 181], [75, 200], [75, 235]] },
};
export const LEAGUE = ['', 'Bronze', 'Silber', 'Gold'];
export const racePrize = (r, c) => Math.round((250 + r.lvl * 130) * [0, 1, 2.2, 4.5][c] / 10) * 10;

export const TURFS = {
  rostn:    { name: 'Rost-Nord', tier: 1, at: 'rostn' }, rostpark: { name: 'Schrottpark', tier: 3, at: 'rostpark' }, rosts: { name: 'Rost-Süd', tier: 4, at: 'rosts' },
  beachw:   { name: 'Weststrand', tier: 6, at: 'beachw' }, beache: { name: 'Oststrand', tier: 8, at: 'beache' }, pier: { name: 'Neon-Pier', tier: 10, at: 'pier' },
  goldpark: { name: 'Goldpark', tier: 13, at: 'goldpark' }, harbor: { name: 'Hafen', tier: 16, at: 'harbor' }, court: { name: 'Syndikat-Vorhof', tier: 20, at: 'court' },
};
export function turfWaves(t) {
  const w = [['grunt', 2 + Math.min(4, t >> 2)], ['grunt', 2, 'gunner', 1 + Math.min(3, t >> 2)]];
  if (t > 3) w.push(['heavy', 1 + (t >> 3), 'gunner', 1 + (t >> 3)]); if (t > 7) w.push(['ninja', 2 + (t >> 3), 'drone', 2]); if (t > 5) w.push(['boss', 1, 'grunt', 1 + (t >> 2)]);
  return w;
}
export function arenaWave(n) {
  const w = ['grunt', Math.min(9, 1 + Math.ceil(n * .7))]; if (n > 2) w.push('gunner', Math.min(6, n >> 1)); if (n > 4) w.push('drone', Math.min(6, (n - 2) >> 1)); if (n > 6) w.push('heavy', Math.min(5, (n - 3) >> 2)); if (n > 9) w.push('ninja', Math.min(6, (n - 5) >> 2)); if (n % 5 === 0) w.push('boss', Math.min(4, Math.ceil(n / 10))); return w;
}

// Zerstörbares: Name, Wert in $, nötige Wucht, cs = Zellgröße, fh = Stockwerkshöhe. Ohne cs fliegt das Ding am Stück weg.
export const MATTER = {
  lamp: { name: 'Laterne', v: 150, str: 4 }, palm: { name: 'Palme', v: 120, str: 7 }, tree: { name: 'Baum', v: 90, str: 6 }, bench: { name: 'Bank', v: 60, str: 3 }, umbrella: { name: 'Sonnenschirm', v: 50, str: 2 }, board: { name: 'Infotafel', v: 80, str: 4 },
  crystal: { name: 'Neonkristall', v: 120, str: 5 }, junk: { name: 'Gerümpel', v: 15, str: 3 }, play: { name: 'Spielgerät', v: 250, str: 5 }, barrier: { name: 'Sperre', v: 250, str: 8, evil: true }, post: { name: 'Pfosten', v: 250, str: 9 }, wheel: { name: 'Riesenrad', v: 80000, str: 15 },
  piece: { name: 'Bauteil', v: 20, str: 5 },
  hedge: { name: 'Hecke', v: 200, str: 3, cs: 2.4, fh: 9 }, rail: { name: 'Geländer', v: 900, str: 5, cs: 4, fh: 9 }, fountain: { name: 'Brunnen', v: 3000, str: 12, cs: 2.3, fh: 9 },
  house: { name: 'Haus', v: 900, str: 9, cs: 2.2, fh: 3.4 }, villa: { name: 'Villa', v: 12000, str: 12, cs: 2.6, fh: 4.6 }, shop: { name: 'Geschäft', v: 8000, str: 12, cs: 2.6, fh: 4.4 }, tower: { name: 'Hochhaus', v: 12000, str: 15, cs: 3.2, fh: 4 }, deco: { name: 'Strandhaus', v: 10000, str: 13, cs: 3, fh: 3 },
  kiosk: { name: 'Spielbude', v: 1800, str: 8, cs: 2.5, fh: 4 }, lab: { name: 'Labor', v: 9000, str: 13, cs: 2.6, fh: 4 }, light: { name: 'Leuchtturm', v: 9000, str: 15, cs: 2, fh: 4 }, guard: { name: 'Rettungsturm', v: 600, str: 5, cs: 2, fh: 2 }, crate: { name: 'Container', v: 500, str: 8, cs: 2.7, fh: 3 },
  synd: { name: 'Syndikat-Turm', v: 300000, str: 18, cs: 4.5, fh: 5, evil: true, lock: 'nova' },
};
export const RAM_COST = [900, 3500, 12000]; // Rammbock-Stufen
export const INSURE = [[1500, 30], [9000, 55], [40000, 80]]; // Preis, Deckung in %
export const WANTED = [400, 3000, 12000, 35000, 90000]; // Sachschaden je Fahndungsstern

export const BIZ = {
  ice:    { name: 'Eisdiele Polar', icon: '🍦', price: 1500, inc: 30, at: [-60, 138.4] },
  surf:   { name: 'Surfshop Welle', icon: '🏄', price: 4000, inc: 75, at: [-110, 138.4] },
  bar:    { name: 'Strandbar Flamingo', icon: '🍹', price: 9000, inc: 160, at: [40, 138.4] },
  hotel:  { name: 'Hotel Azur', icon: '🏨', price: 22000, inc: 370, at: [130, 138.4] },
  motel:  { name: 'Motel Palme', icon: '🌴', price: 14000, inc: 240, at: [-170, 138.4] },
  tv:     { name: 'Sender Neon TV', icon: '📺', price: 48000, inc: 760, at: [190, 138.4] },
  wheel:  { name: 'Riesenrad', icon: '🎡', price: 80000, inc: 1200, at: [62, 244] },
  yard:   { name: 'Werft Volt', icon: '⚓', price: 130000, inc: 1900, at: [-118, 372] },
  arena:  { name: 'Volt-Arena', icon: '🏟️', price: 220000, inc: 3100, at: [40, 316] },
  tower:  { name: 'Syndikat-Turm', icon: '👑', price: 600000, inc: 8000, at: [-12, 386], need: 'nova' },
};
export const bizCost = (k, l) => Math.round(BIZ[k].price * (l ? .45 * 1.42 ** l : 1) / 10) * 10; // l = aktuelle Stufe
export const bizIncome = (k, l) => Math.round(BIZ[k].inc * l * (1 + l * .08));

export const JOBS = {
  parcel: { name: 'Paketbote', icon: '📦', desc: 'Zu Fuß oder mit Fahrzeug, ohne Zeitdruck', lvl: 1 },
  taxi:   { name: 'Taxi', icon: '🚕', desc: 'Fahrgäste abholen und ans Ziel bringen', lvl: 1 },
  express:{ name: 'Eilkurier', icon: '⏱️', desc: 'Guter Lohn, aber die Uhr läuft', lvl: 2 },
  rush:   { name: 'Crash-Rausch', icon: '🧨', desc: 'Eine Minute lang alles kurz und klein fahren. NEON TV zahlt für den Schaden', lvl: 2 },
  demo:   { name: 'Abrissfirma', icon: '🏚️', desc: 'Hochhäuser legal einreißen, Bulldozer inklusive. Schaden daneben kostet Lohn', lvl: 3 },
  medic:  { name: 'Rettungsdienst', icon: '🚑', desc: 'Patienten einsammeln und in die Klinik bringen', lvl: 4 },
  fire:   { name: 'Feuerwehr', icon: '🔥', desc: 'Brände löschen, bevor sie sich ausbreiten', lvl: 5 },
  bounty: { name: 'Kopfgeldjäger', icon: '🎯', desc: 'Flüchtige Fahrzeuge rammen oder beschießen', lvl: 7 },
  guard:  { name: 'Personenschutz', icon: '🛡️', desc: 'Halte Angreifer von einem VIP fern', lvl: 9 },
};
export const jobRank = n => Math.min(10, 1 + Math.floor(n / 4));

export const FISH = [['Neonsardine', 20, 30], ['Glitzerhering', 28, 24], ['Pixelbarsch', 40, 18], ['Laserforelle', 60, 14], ['Kabelaal', 85, 10], ['Hologrammhai', 160, 7], ['Discoqualle', 130, 7], ['Turbotunfisch', 220, 5], ['Goldkarpfen 4000', 400, 3], ['Quantenkrake', 650, 2], ['Sternenwal', 1500, .7], ['Alter Turnschuh', 1, 9]];

// Statistik -> Erfolge in drei Stufen
export const ACH = {
  km: ['Kilometerfresser', '🛣️', [10, 80, 400], 'km gefahren'], run: ['Gut zu Fuß', '👟', [3, 20, 80], 'km gelaufen'], jobs: ['Arbeitstier', '💼', [5, 40, 150], 'Jobs erledigt'],
  ko: ['Straßenheld', '💥', [10, 150, 1000], 'Gegner besiegt'], boss: ['Bossjäger', '👹', [1, 10, 40], 'Bosse besiegt'], wins: ['Rennlegende', '🏁', [1, 12, 40], 'Rennen gewonnen'],
  loot: ['Langfinger', '💎', [3, 30, 150], 'Wertsachen gestohlen'], escape: ['Unfassbar', '🚨', [2, 20, 100], 'Mal der Polizei entkommen'], give: ['Robin Hood', '🧡', [500, 20000, 100000], '$ gespendet'],
  build: ['Architekt', '🏗️', [5, 80, 300], 'Bauteile gesetzt'], fish: ['Anglerglück', '🎣', [3, 40, 200], 'Fische gefangen'], drift: ['Querfahrer', '💨', [500, 10000, 60000], 'Driftpunkte'],
  air: ['Überflieger', '🪂', [5, 60, 300], 's Flugzeit bei Sprüngen'], near: ['Haarscharf', '😱', [10, 150, 800], 'knappe Überholmanöver'], dance: ['Tanzkönig', '🕺', [1, 10, 40], 'Tänze geschafft'],
  arcade: ['Highscore', '🕹️', [3, 25, 100], 'Runden am Automaten'], pets: ['Tierfreund', '🐾', [3, 40, 200], 'Tiere gestreichelt'], cells: ['Sammler', '🔋', [10, 200, 1000], 'Energiezellen'],
  event: ['Zur rechten Zeit', '⚡', [2, 20, 80], 'Stadtereignisse gemeistert'], earned: ['Tycoon', '💰', [5000, 200000, 3000000], '$ verdient'], heist: ['Meistercoup', '🏦', [1, 5, 20], 'Bankcoups'],
  smash: ['Abrissbirne', '🧨', [25, 400, 3000], 'Mal etwas zerlegt'], razed: ['Dem Erdboden gleich', '🏚️', [1, 20, 120], 'Gebäude eingerissen'], dmg: ['Millionenschaden', '💸', [20000, 400000, 5000000], '$ Schaden'],
};
export const ACH_REWARD = [[250, 80], [2500, 500], [20000, 3000]];
// Laufende Ziele: [Statistik, Text, Menge auf Stufe 1, Zuwachs pro Stufe]
export const GOALS = [
  ['jobs', 'Erledige # Jobs', 2, .12], ['ko', 'Besiege # Gegner', 5, .8], ['wins', 'Gewinne # Rennen', 1, .05], ['cells', 'Sammle # Energiezellen', 6, .3], ['drift', 'Sammle # Driftpunkte', 250, 60], ['near', 'Schaffe # knappe Überholmanöver', 4, .5],
  ['smash', 'Zerlege # Dinge', 12, 1], ['razed', 'Reiße # Gebäude ein', 1, .06], ['fish', 'Fange # Fische', 2, .12], ['pets', 'Streichle # Tiere', 3, .1], ['loot', 'Stiehl # Wertsachen', 2, .12], ['give', 'Spende # $ im Rostviertel', 100, 90], ['event', 'Meistere # Stadtereignisse', 1, .06], ['km', 'Fahre # km', 3, .25], ['build', 'Setze # Bauteile', 4, .2], ['arcade', 'Spiele # Runden am Automaten', 1, .06], ['dance', 'Schaffe # Tänze', 1, .05], ['air', 'Sammle # s Flugzeit mit Sprüngen', 3, .3],
];
const ONE = { jobs: 'Erledige einen Job', ko: 'Besiege einen Gegner', wins: 'Gewinne ein Rennen', razed: 'Reiße ein Gebäude ein', fish: 'Fange einen Fisch', pets: 'Streichle ein Tier', loot: 'Stiehl eine Wertsache', event: 'Meistere ein Stadtereignis', arcade: 'Spiele eine Runde am Automaten', dance: 'Schaffe einen Tanz' };
export const goalText = (G, n) => (n === 1 && ONE[G[0]]) || G[1].replace('#', n.toLocaleString('de-DE'));
export const goalReward = l => ({ money: 150 + l * l * 6 + l * 60, xp: 60 + l * 22 });

export const TUTORIAL = [
  { t: 'Lauf zum leuchtenden Kristall', at: [0, 146], r: 3, pay: 50 },
  { t: 'Steig in das Auto am Straßenrand', test: 'car', at: [14, 134.6], pay: 100 },
  { t: 'Fahr zum Brunnen in der Stadtmitte', at: [18, 15], r: 12, pay: 150 },
  { t: 'Sprich mit Mira am Brunnen und starte ihre erste Mission', test: 'mission', at: [8, 3], pay: 200 },
  { t: 'Kaufe einen Blaster bei BLASTER & CO', test: 'weapon', at: 'shop:guns', pay: 250 },
  { t: 'Erreiche Stufe 3 (Jobs, Rennen und Missionen geben XP)', test: 'level', pay: 300 },
  { t: 'Verteile deinen Skillpunkt im Handy', test: 'skill', pay: 300 },
];
export const HATS = { none: ['Kein Hut', 0], cap: ['Kappe', 150], shades: ['Neonbrille', 300], mohawk: ['Irokese', 600], helmet: ['Astrohelm', 2500], horns: ['Hörner', 4000], halo: ['Heiligenschein', -1], crown: ['Krone von NEON CITY', -1] };
export const SHOPS_BUFF = [['Hyperburger', 'Volles Leben', 30, 'hp'], ['Plasma-Shake', '60 s lang doppeltes Nitro', 80, 'nitro'], ['Power-Bowl', '90 s lang +50 % Schaden', 160, 'power'], ['Glückskeks', '3 min lang +50 % XP', 300, 'xp']];

// Rampen: x, z, Richtung (0:+z 1:+x 2:-z 3:-x), Breite, Länge, Höhe
export const RAMPS = [[-190, 172, 1, 6, 10, 3], [-75, 172, 1, 6, 10, 3], [115, 172, 1, 6, 10, 3.4], [215, 172, 3, 6, 10, 3], [239.5, 60, 2, 6, 11, 3.6], [239.5, -60, 0, 6, 11, 3.6], [-239.5, 60, 2, 6, 11, 3.6], [-239.5, -60, 0, 6, 11, 3.6], [-100, -139.5, 1, 6, 11, 3.6], [100, -139.5, 3, 6, 11, 3.6], [-88, 310, 0, 8, 12, 4.4], [-70, 345, 3, 8, 12, 4], [-110, 345, 2, 8, 12, 5]];
