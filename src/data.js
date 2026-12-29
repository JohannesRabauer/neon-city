// Inhalte und Fortschritt: alles, was es in der Stadt zu tun gibt. Reine Daten, damit Tests sie prüfen können.
import { tr, num } from './i18n.js';


export const MAX_LEVEL = 50;
export const xpFor = l => Math.round(60 + 40 * l ** 1.5); // XP von Stufe l bis l+1
export function levelOf(xp) { let l = 1; while (l < MAX_LEVEL && xp >= xpFor(l)) xp -= xpFor(l++); return { l, xp, need: xpFor(l) }; }

export const SKILLS = {
  hp:    { name: tr('Ausdauer'), icon: '❤️', desc: tr('+20 Leben pro Rang') },
  speed: { name: 'Sprinter', icon: '👟', desc: tr('+5 % Lauftempo pro Rang') },
  nitro: { name: 'Nitro', icon: '🔥', desc: tr('+20 % Nitro pro Rang') },
  power: { name: tr('Kampfkraft'), icon: '💥', desc: tr('+12 % Schaden pro Rang') },
  thief: { name: tr('Langfinger'), icon: '🧤', desc: tr('Schneller knacken, mehr Platz, weniger Alarm') },
  biz:   { name: tr('Geschäftssinn'), icon: '📈', desc: tr('+10 % Einnahmen aus Miete und Firmen') },
  pay:   { name: tr('Verhandeln'), icon: '🤝', desc: tr('+8 % Lohn für Jobs und Missionen') },
  calm:  { name: tr('Schatten'), icon: '🌙', desc: tr('Die Polizei verliert dich 15 % schneller') },
};
export const WEAPONS = {
  bat:     { name: tr('Neonschläger'), icon: '🏏', price: 0,     lvl: 1,  dmg: 26, rate: 2.2, range: 3 },
  blaster: { name: 'Blaster',      icon: '🔫', price: 350,   lvl: 2,  dmg: 14, rate: 3.6, range: 38, speed: 62, color: 0x19f0ff },
  smg:     { name: 'Pulsar',       icon: '⚡', price: 2600,  lvl: 7,  dmg: 9,  rate: 9.5, range: 34, speed: 70, spread: .06, color: 0xff3df2 },
  shot:    { name: tr('Streuer'),      icon: '💠', price: 5200,  lvl: 12, dmg: 12, rate: 1.3, range: 20, speed: 58, spread: .2, n: 8, color: 0xffd84d },
  laser:   { name: tr('Prisma'),       icon: '🌈', price: 14000, lvl: 19, dmg: 46, rate: 1.7, range: 75, speed: 150, pierce: true, color: 0x37ff9f },
  boom:    { name: tr('Wummer'),       icon: '🚀', price: 26000, lvl: 27, dmg: 95, rate: .8,  range: 60, speed: 34, boom: 6.5, color: 0xff7a1f },
};
export const upgradeCost = (k, l) => Math.round((WEAPONS[k].price * .5 + 300) * l);
export const ENEMIES = {
  grunt:  { name: tr('Schläger'),    hp: 42,  dmg: 8,  sp: 5.2, range: 1.9, rate: 1.1, xp: 14, cash: 18, shirt: 0xff2f8f },
  gunner: { name: tr('Schütze'),     hp: 34,  dmg: 7,  sp: 4,   range: 21,  rate: .8,  xp: 18, cash: 24, shirt: 0x9b2fff, shoot: 24 },
  heavy:  { name: tr('Brocken'),     hp: 150, dmg: 20, sp: 3.4, range: 2.4, rate: .7,  xp: 45, cash: 60, shirt: 0xff7a1f, size: 1.35 },
  drone:  { name: tr('Drohne'),      hp: 28,  dmg: 6,  sp: 8,   range: 17,  rate: 1,   xp: 20, cash: 26, shoot: 28, fly: true },
  ninja:  { name: 'Phantom',     hp: 60,  dmg: 13, sp: 8.4, range: 1.9, rate: 1.7, xp: 34, cash: 40, shirt: 0x15152a },
  boss:   { name: 'Boss',        hp: 620, dmg: 16, sp: 4.2, range: 24,  rate: 1.3, xp: 260, cash: 600, shirt: 0xffd84d, size: 2.1, shoot: 26, boss: true },
};
export const enemyScale = tier => ({ hp: 1 + (tier - 1) * .3, dmg: 1 + (tier - 1) * .075, pay: 1 + (tier - 1) * .3 });

const N = (i, j) => [(i - 4.5) * 50, (j - 2.5) * 50]; // Kreuzung im Straßenraster
export const PLACES = {
  start: [0, 136], beach: [30, 166], beachw: [-150, 165], beache: [170, 165], pier: [75, 252], pierin: [75, 200], bridge: [-25, 235], island: [-25, 300], court: [-25, 368], arena: [40, 340], stunt: [-88, 325], harbor: [-105, 392], light: [62, 404],
  marina: [-109, 200], rostpark: [-150, -6], goldpark: [146, 6], lodge: [-100, -248], lake: [84, -266], peakin: [-25, -238], runway: [560, 40], hangar: [420, -122], gate: [410, 62], templein: [-470, 44], village: [-420, 118], junglein: [-352, -25], lagoon: [-474, 90], ignis: [270, 392], ignislab: [312, 500], lavalake: [494, 600], rostn: [-199, -49], rosts: [-99, 101], north: [0, -138], west: [-238, 0], east: [238, 0], nw: [-238, -138], ne: [238, -138], isle1: [211, 301], isle2: [-279, 31], isle3: [-195, 340], isle4: [130, -187], plaza: [0, 15],
};
export const STATIONS = [[tr('Stadtmitte'), 0, 15], ['Ocean Drive', 0, 136], [tr('Rostviertel'), -150, -32.4], [tr('Goldhügel'), 150, -32.4], [tr('Neon-Pier'), 75, 192], ['Volt Island', -25, 296], [tr('Kristallberge'), -10, -242], ['Nova Airport', 346, 10], [tr('Smaragddschungel'), -352, -14], [tr('Vulkaninsel Ignis'), 270, 402]];

export const CONTACTS = {
  mira:  { name: 'Mira', icon: '📦', at: [8, 3], shirt: 0xffc400, lvl: 1, about: tr('Kurierin mit großen Plänen') },
  elif:  { name: tr('Oma Elif'), icon: '🧡', at: [-97.5, 4], shirt: 0xff8a5c, lvl: 2, about: tr('Das Herz des Rostviertels') },
  vex:   { name: 'DJ Vex', icon: '🎧', at: [55, 66.4], shirt: 0xff3df2, lvl: 4, about: tr('Clubchef und Rennfahrer') },
  quark: { name: 'Prof. Quark', icon: '🧪', at: [-12, 296], shirt: 0xffffff, lvl: 8, about: tr('Genie auf Volt Island') },
  katze: { name: tr('Die Katze'), icon: '🐈‍⬛', at: [150, 6], shirt: 0x15152a, lvl: 12, about: tr('Meisterdiebin vom Goldhügel') },
  nova:  { name: tr('Kommissarin Nova'), icon: '🛡️', at: [6, -82.4], shirt: 0x2a6bff, lvl: 18, about: tr('Will das Syndikat stoppen') },
};
// Schritte: say, go, kill (Wellen), get (einsammeln), steal, lose (abhängen), hold (überleben), chase (Fahrzeug stoppen), hack, race.
const M = (t, tier, pay, s, o) => ({ t, tier, pay, xp: 90 + tier * tier * 26 + tier * 60, s, ...o });
export const MISSIONS = {
  mira: [
    M(tr('Neu in der Stadt'), 1, 300, [{ say: tr('Hi! Ich bin Mira. Bring dieses Paket zur Klinik, dann reden wir weiter.') }, { go: 'shop:clinic', t: tr('Bring das Paket zur KLINIK') }, { say: tr('Super! Hol dir unterwegs einen Burger, der heilt dich.') }, { go: 'shop:burger', t: tr('Schau beim HYPERBURGER vorbei') }]),
    M(tr('Zustellung mit Aussicht'), 1, 450, [{ say: tr('Fünf Pakete sind am Strand aus dem Laster gefallen. Sammelst du sie ein?') }, { get: 5, at: 'beach', r: 16, t: tr('Sammle die Pakete am Strand') }, { go: 'pierin', t: tr('Bring sie zum Neon-Pier'), time: 60 }]),
    M(tr('Der gestohlene Van'), 2, 700, [{ say: tr('Die Neon-Rowdys haben unseren Van geklaut. Hol ihn zurück!') }, { kill: 'rostpark', w: [['grunt', 2]], t: tr('Vertreibe die Rowdys im Park') }, { steal: 'van', at: 'rostpark', t: tr('Steig in den Van') }, { go: 'shop:courier', veh: 1, t: tr('Bring den Van zur JOB-ZENTRALE') }]),
    M(tr('Express nach Volt Island'), 3, 1100, [{ say: tr('Medikamente für die Insel. Über die Brücke, und zwar schnell!') }, { go: 'island', t: tr('Über die Brücke nach Volt Island'), time: 75 }, { go: 'light', t: tr('Zum Leuchtturm'), time: 40 }]),
    M(tr('Überfall auf die Zentrale'), 5, 2200, [{ say: tr('Sie greifen uns an! Halte die Straße vor der Zentrale!') }, { kill: 'shop:courier', w: [['grunt', 4], ['grunt', 3, 'gunner', 2], ['heavy', 1, 'gunner', 2]], t: tr('Verteidige die JOB-ZENTRALE') }, { chase: 'sport', hp: 260, t: tr('Stoppe den Anführer in seinem Neon GT') }]),
    M(tr('Miras großer Traum'), 8, 5000, [{ say: tr('Ein letzter Auftrag: Drei Lieferungen, eine Uhr, keine Fehler.') }, { go: 'nw', t: tr('Lieferung 1: Nordwestküste'), time: 70 }, { go: 'ne', t: tr('Lieferung 2: Nordostküste'), time: 60 }, { go: 'pier', t: tr('Lieferung 3: Spitze des Piers'), time: 70 }, { kill: 'pier', w: [['ninja', 3], ['gunner', 4], ['boss', 1]], t: tr('Ein Hinterhalt! Besiege sie') }, { say: tr('Wir haben es geschafft. Die halbe Firma gehört dir, wenn du willst.') }]),
  ],
  elif: [
    M(tr('Suppe für alle'), 1, 250, [{ say: tr('Kind, hilf einer alten Frau. Hol Zutaten vom NOVA MARKT.') }, { go: 'shop:market', t: tr('Hol Zutaten beim NOVA MARKT') }, { go: 'rosts', t: tr('Bring sie ins südliche Rostviertel') }, { go: 'rostn', t: tr('Und eine Portion in den Norden') }]),
    M(tr('Saubere Straßen'), 1, 400, [{ say: tr('Überall liegt Elektroschrott. Räumen wir auf!') }, { get: 8, at: 'rostpark', r: 14, t: tr('Sammle Schrott im Park') }, { go: 'shop:workshop', t: tr('Bring ihn zur WERKSTATT') }]),
    M(tr('Nicht mit uns'), 3, 900, [{ say: tr('Diese Schläger erpressen unsere Nachbarn. Zeig ihnen, dass das vorbei ist.') }, { kill: 'rostn', w: [['grunt', 3], ['grunt', 2, 'gunner', 1]], t: tr('Besiege die Erpresser') }]),
    M(tr('Strom fürs Viertel'), 5, 1800, [{ say: tr('Im Goldhügel liegen ungenutzte Energiekerne. Im Rostviertel sitzen Kinder im Dunkeln.') }, { get: 6, at: 'goldpark', r: 14, t: tr('Sammle Energiekerne im Goldpark') }, { lose: 2, t: tr('Häng die Polizei ab') }, { hack: 5, t: tr('Schließe das Netz an') }]),
    M(tr('Die lange Nacht'), 7, 3200, [{ say: tr('Heute Nacht kommen sie alle. Bleib bei uns.') }, { hold: 90, at: 'rosts', w: ['grunt', 'gunner', 'ninja'], t: tr('Beschütze das Viertel') }]),
    M(tr('Für die Nachbarschaft'), 10, 7500, [{ say: tr('Ihr Anführer nennt sich „Rostfaust“. Beenden wir das.') }, { kill: 'rostpark', w: [['grunt', 5, 'gunner', 2], ['heavy', 2, 'ninja', 2], ['boss', 1, 'gunner', 2]], t: tr('Besiege Rostfaust und seine Leute') }, { say: tr('Du bist jetzt Familie. Komm sonntags zum Essen.') }]),
  ],
  vex: [
    M(tr('Zeig, was du kannst'), 2, 600, [{ say: tr('Du willst zu meiner Crew? Fahr erst mal ein Rennen.') }, { race: 'sprint', c: 1, t: tr('Gewinne den City Sprint') }]),
    M(tr('Verlorene Platten'), 3, 900, [{ say: tr('Meine Vinylsammlung treibt am Strand. VINYL! Im Jahr 4000!') }, { get: 7, at: 'beache', r: 18, t: tr('Rette die Platten am Oststrand') }, { go: 'shop:club', t: tr('Bring sie in den CLUB VEX'), time: 70 }]),
    M(tr('Heiße Kiste'), 5, 1900, [{ say: tr('Am Goldpark steht ein Wagen, der eigentlich mir gehört. Eigentlich.') }, { steal: 'sport', at: 'goldpark', stars: 3, t: tr('Klau den Neon GT') }, { lose: 0, t: tr('Häng die Polizei ab') }, { go: 'shop:club', veh: 1, t: tr('Bring ihn zum CLUB VEX') }]),
    M(tr('Rund um die Insel'), 7, 3000, [{ say: tr('Auf dem Wasser zeigt sich der wahre Fahrer.') }, { race: 'coast', c: 2, t: tr('Gewinne das Bootsrennen') }]),
    M(tr('Türsteher gesucht'), 9, 4600, [{ say: tr('Ungebetene Gäste vor dem Club. Du bist heute Security.') }, { kill: 'shop:club', w: [['grunt', 5], ['ninja', 4], ['heavy', 3], ['gunner', 5, 'drone', 3]], t: tr('Räum vor dem Club auf') }]),
    M(tr('König der Nacht'), 13, 12000, [{ say: tr('Der Neon-Nacht-GP. Schlag alle, und die Straße gehört dir.') }, { race: 'gp', c: 3, t: tr('Gewinne den Neon-Nacht-GP') }, { say: tr('Unfassbar. Ich widme dir einen Track!') }]),
  ],
  quark: [
    M(tr('Proben im Sand'), 4, 1300, [{ say: tr('Faszinierend! Quantenkristalle! Einsammeln, bitte. Nicht ablecken.') }, { get: 9, at: 'stunt', r: 24, t: tr('Sammle Quantenkristalle') }]),
    M(tr('Fehlfunktion'), 5, 2000, [{ say: tr('Meine Drohnen haben Gefühle entwickelt. Vor allem Wut.') }, { kill: 'light', w: [['drone', 3], ['drone', 5]], t: tr('Schalte die Drohnen ab') }]),
    M(tr('Hoch hinaus'), 7, 3200, [{ say: tr('Teste meinen Skyglider. Die Bremsen sind … theoretisch.') }, { race: 'rings', c: 1, t: tr('Flieg durch die Himmelsringe') }]),
    M(tr('Datendiebstahl'), 9, 4800, [{ say: tr('Das Syndikat hat meine Pläne. Ich will sie zurück.') }, { kill: 'court', w: [['gunner', 4], ['drone', 4, 'gunner', 2]], t: tr('Räum den Vorhof des Turms') }, { hack: 7, t: tr('Knacke die Datenbank') }, { go: 'island', t: tr('Bring die Pläne zu Quark'), time: 45 }]),
    M(tr('Der letzte Test'), 12, 8500, [{ say: tr('Schwarmintelligenz! Leider im Angriffsmodus.') }, { hold: 120, at: 'stunt', w: ['drone', 'drone', 'ninja'], t: tr('Überlebe den Schwarm') }]),
    M(tr('Projekt Titan'), 15, 16000, [{ say: tr('Nun ja. Ich habe einen Riesenroboter gebaut. Bitte entschuldige.') }, { kill: 'harbor', w: [['drone', 6], ['boss', 1, 'drone', 3]], t: tr('Besiege den Titan') }, { say: tr('Wissenschaftlich gesehen war das großartig.') }]),
  ],
  katze: [
    M(tr('Samtpfoten'), 6, 2600, [{ say: tr('Ein kleiner Test: Sei schnell und lass dich nicht erwischen.') }, { hack: 5, t: tr('Knacke das Schloss') }, { get: 5, at: 'goldpark', r: 13, t: tr('Nimm die Juwelen') }, { lose: 2, t: tr('Verschwinde') }]),
    M(tr('Fluchtwagen'), 8, 4000, [{ say: tr('Der Royal steht an der Ostküste. Er wird bewacht.') }, { kill: 'east', w: [['gunner', 4, 'heavy', 1]], t: tr('Schalte die Wachen aus') }, { steal: 'limo', at: 'east', stars: 3, t: tr('Nimm den Royal 4000') }, { go: 'west', veh: 1, t: tr('Bring ihn quer durch die Stadt'), time: 110 }]),
    M(tr('Die Yacht'), 10, 6200, [{ say: tr('Eine Yacht voller Gold ankert bei der Ostinsel. Nimm ein Boot.') }, { go: 'isle1', t: tr('Fahr zur Ostinsel') }, { kill: 'isle1', w: [['ninja', 4]], t: tr('Besiege die Wachen') }, { get: 6, at: 'isle1', r: 8, t: tr('Nimm das Gold') }, { go: 'marina', t: tr('Zurück zum Jachthafen') }]),
    M('Nova Bank', 13, 11000, [{ say: tr('Die Bank. Heute. Atme durch.') }, { go: 'shop:bank', t: tr('Geh zur NOVA BANK') }, { hack: 8, t: tr('Öffne den Tresor') }, { lose: 4, t: tr('Häng die Polizei ab') }, { go: 'harbor', t: tr('Bring die Beute zum Hafen') }]),
    M(tr('Doppeltes Spiel'), 16, 17000, [{ say: tr('Jemand hat uns verraten. Er flieht gerade.') }, { chase: 'limo', hp: 900, t: tr('Stoppe den Verräter') }, { kill: 'beachw', w: [['ninja', 6], ['heavy', 4], ['boss', 1]], t: tr('Besiege seine Leibwache') }]),
    M(tr('Die Krone'), 20, 30000, [{ say: tr('Das Meisterstück: Die Krone von NEON CITY, im Turm des Syndikats.') }, { kill: 'court', w: [['gunner', 6, 'drone', 4], ['heavy', 4, 'ninja', 4]], t: tr('Räum den Vorhof') }, { hack: 10, t: tr('Knacke den Kronentresor') }, { lose: 5, t: tr('Entkomme der ganzen Stadt') }, { say: tr('Behalte sie. Du hast sie dir verdient.') }], { gift: 'crown' }),
  ],
  nova: [
    M('Undercover', 10, 6000, [{ say: tr('Ich weiß, wer du bist. Hilf mir, und ich vergesse es.') }, { chase: 'van', hp: 700, t: tr('Stoppe den Schmugglervan') }, { get: 7, at: 'harbor', r: 14, t: tr('Sichere die Beweise am Hafen') }]),
    M(tr('Razzia'), 13, 10000, [{ say: tr('Drei Lager, eine Nacht.') }, { kill: 'rosts', w: [['grunt', 6, 'gunner', 3]], t: tr('Lager 1: Rostviertel') }, { kill: 'beache', w: [['ninja', 4, 'gunner', 4]], t: tr('Lager 2: Oststrand') }, { kill: 'harbor', w: [['heavy', 4, 'drone', 5]], t: tr('Lager 3: Hafen') }]),
    M('Blackout', 16, 16000, [{ say: tr('Das Syndikat dreht der Stadt den Strom ab. Vier Knoten, wenig Zeit.') }, { go: 'west', t: tr('Knoten West'), time: 90 }, { hack: 6, t: tr('Neustart') }, { go: 'north', t: tr('Knoten Nord'), time: 80 }, { hack: 7, t: tr('Neustart') }, { go: 'east', t: tr('Knoten Ost'), time: 80 }, { hack: 8, t: tr('Neustart') }]),
    M(tr('Sturm auf den Turm'), 20, 28000, [{ say: tr('Es ist so weit. Ganz NEON CITY steht hinter dir.') }, { kill: 'court', w: [['grunt', 8, 'gunner', 4], ['ninja', 6, 'drone', 4], ['heavy', 6], ['boss', 1, 'drone', 4]], t: tr('Stürme den Vorhof') }]),
    M('KRONOS', 25, 60000, [{ say: tr('KRONOS selbst. Die Maschine, die das Syndikat lenkt. Beende es.') }, { hack: 10, t: tr('Schalte seinen Schild ab') }, { kill: 'court', w: [['boss', 1, 'drone', 6], ['boss', 2], ['boss', 3, 'ninja', 4]], t: tr('Besiege KRONOS') }, { say: tr('Es ist vorbei. NEON CITY ist frei, und sie gehört allen.') }], { gift: 'halo', finale: true }),
  ],
};
export const MISSION_COUNT = Object.values(MISSIONS).reduce((s, m) => s + m.length, 0);

export const RACES = {
  sprint: { name: 'City Sprint', kind: 'car', lvl: 1, laps: 1, pts: [N(3, 1), N(6, 1), N(6, 4), N(3, 4), N(3, 1)] },
  rust:   { name: tr('Rostrunde'), kind: 'car', lvl: 2, laps: 2, pts: [N(0, 1), N(3, 1), N(3, 3), N(1, 3), N(1, 5), N(0, 5), N(0, 1)] },
  villa:  { name: tr('Villenring'), kind: 'car', lvl: 5, laps: 2, pts: [N(6, 0), N(9, 0), N(9, 5), N(7, 5), N(7, 2), N(6, 2), N(6, 0)] },
  ocean:  { name: 'Ocean Drive', kind: 'car', lvl: 3, laps: 2, pts: [N(0, 5), N(9, 5), N(9, 4), N(0, 4), N(0, 5)] },
  volt:   { name: tr('Volt-Island-Rallye'), kind: 'car', lvl: 9, laps: 1, k: .8, pts: [N(2, 5), N(4, 5), [-25, 200], [-25, 300], [-95, 305], [-95, 365], [-25, 372], [-25, 290], [-25, 140], N(4, 5), N(7, 5), N(7, 3), N(2, 3), N(2, 5)] },
  tour:   { name: 'Grand Tour', kind: 'car', lvl: 13, laps: 2, pts: [N(0, 0), N(9, 0), N(9, 5), N(0, 5), N(0, 0)] },
  gp:     { name: tr('Neon-Nacht-GP'), kind: 'car', lvl: 18, laps: 3, pts: [N(2, 0), N(5, 0), N(5, 2), N(8, 2), N(8, 5), N(4, 5), N(4, 3), N(1, 3), N(1, 1), N(2, 1), N(2, 0)] },
  coast:  { name: tr('Küstenlauf'), kind: 'boat', lvl: 6, laps: 1, pts: [[-60, 215], [-180, 235], [-165, 300], [-155, 445], [-20, 450], [110, 446], [140, 420], [140, 330], [128, 262], [102, 279], [34, 279], [20, 225]] },
  wave:   { name: tr('Wellenreiter'), kind: 'boat', lvl: 14, laps: 2, pts: [[150, 220], [270, 220], [275, 330], [180, 340], [150, 270], [150, 220]] },
  rings:  { name: tr('Himmelsringe'), kind: 'fly', lvl: 8, laps: 1, pts: [[-25, 300, 12], [-25, 200, 30], [0, 100, 56], [75, 0, 62], [150, -90, 40], [0, -140, 30], [-90, -142, 34], [-160, -60, 45], [-150, 80, 30], [-60, 180, 15]] },
  tower:  { name: tr('Turmslalom'), kind: 'fly', lvl: 16, laps: 2, k: .82, pts: [[-75, -75, 16], [-25, -75, 20], [-25, -25, 26], [25, -25, 32], [25, -75, 26], [75, -75, 20], [75, 25, 34], [25, 25, 40], [25, 75, 30], [-25, 75, 22], [-25, 25, 28], [-75, 25, 20], [-75, -75, 16]] },
  loop:   { name: tr('Große Runde'), kind: 'car', lvl: 7, laps: 1, pts: [N(4, 5), N(9, 5), N(9, 3), [340, 25], [430, 25], [430, 160], [430, 392], [250, 392], [85, 392], [40, 376], [-25, 372], [-25, 290], [-25, 140], N(4, 5)] },
  peak:   { name: tr('Gipfelsturm'), kind: 'car', lvl: 10, laps: 1, k: .74, pts: [N(4, 1), N(4, 0), [-25, -240], [-60, -250], [-60, -300], [60, -296], [90, -288], [90, -332], [40, -338], [-5, -322], [-20, -319], [-20, -368], [10, -362], [30, -354], [30, -402], [0, -425]] },
  drag:   { name: tr('Startbahn-Sprint'), kind: 'car', lvl: 4, laps: 2, pts: [[546, 150], [546, -150], [574, -150], [574, 150], [546, 150]] },
  safari: { name: tr('Dschungel-Safari'), kind: 'car', lvl: 6, laps: 1, k: .8, pts: [N(1, 2), N(0, 2), [-340, -25], [-420, -25], [-420, 44], [-490, 44], [-420, 44], [-420, 124], [-420, -25], [-340, -25], N(0, 2)] },
  ocean7: { name: tr('Weltumrundung'), kind: 'boat', lvl: 10, laps: 1, pts: [[-90, 230], [-280, 230], [-300, 80], [-290, -25], [-280, -190], [-25, -187], [85, -188], [130, -211], [175, -188], [230, -190], [268, -160], [290, 25], [290, 240], [165, 392], [165, 470], [-60, 470], [-170, 420], [-160, 260], [-90, 230]] },
  sky:    { name: tr('Himmelsreise'), kind: 'fly', lvl: 12, laps: 1, pts: [[0, 165, 14], [-25, 140, 60], [-25, -60, 60], [30, -300, 40], [24, -470, 58], [200, -300, 50], [440, -110, 30], [560, 60, 26], [430, 280, 30], [405, 460, 46], [250, 392, 26], [60, 350, 22], [0, 165, 14]] },
  run:    { name: tr('Strandlauf'), kind: 'foot', lvl: 1, laps: 1, pts: [[-10, 137], [-60, 165], [-10, 180], [30, 160], [60, 178], [75, 181], [75, 200], [75, 235]] },
};
// Geheime Tunnelrennen: Strecken auf dem Straßenraster und zehn Gegner vom leichtesten zum Chef
export const TUNNELS = [
  { name: tr('Rattenring'), pts: [[3, 2], [6, 2], [6, 4], [3, 4], [3, 2]] },
  { name: tr('Kanal 9'), pts: [[3, 2], [6, 2], [6, 0], [9, 0], [9, 2], [8, 2], [8, 4], [3, 4], [3, 2]] },
  { name: tr('Die vergessene U-Bahn'), pts: [[3, 2], [3, 0], [1, 0], [1, 3], [0, 3], [0, 5], [3, 5], [3, 4], [6, 4], [6, 2], [3, 2]] },
  { name: tr('Herz der Stadt'), pts: [[3, 2], [3, 0], [9, 0], [9, 2], [8, 2], [8, 5], [0, 5], [0, 3], [1, 3], [1, 2], [3, 2]] },
];
export const DUELS = [
  { who: tr('Rost-Rudi'), car: 'city', color: 0xff8a1f, t: 0, laps: 2 }, { who: tr('Blinker-Bea'), car: 'van', color: 0xffd84d, t: 0, laps: 2, rev: 1 }, { who: tr('Schrauber-Sven'), car: 'buggy', color: 0x37e09a, t: 1, laps: 1 },
  { who: tr('Neon-Nele'), car: 'sport', color: 0xff3df2, t: 2, laps: 1 }, { who: tr('Der Maulwurf'), car: 'truck', color: 0x7a5b46, t: 1, laps: 2, rev: 1 }, { who: tr('Lady Funke'), car: 'bike', color: 0xff5c7a, t: 0, laps: 3 },
  { who: tr('Doppel-Null'), car: 'limo', color: 0x3a3f52, t: 2, laps: 2, rev: 1 }, { who: tr('Die Spinne'), car: 'hyper', color: 0x37ff9f, t: 3, laps: 1 }, { who: tr('Chrom-Charlie'), car: 'hyper', color: 0xc9d2ea, t: 1, laps: 3 }, { who: tr('Der Schatten'), car: 'phantom', color: 0x2a1a50, t: 3, laps: 2, rev: 1 },
];
export const LEAGUE = ['', 'Bronze', tr('Silber'), 'Gold'];
export const racePrize = (r, c) => Math.round((250 + r.lvl * 130) * [0, 1, 2.2, 4.5][c] / 10) * 10;

export const TURFS = {
  rostn:    { name: tr('Rost-Nord'), tier: 1, at: 'rostn' }, rostpark: { name: tr('Schrottpark'), tier: 3, at: 'rostpark' }, rosts: { name: tr('Rost-Süd'), tier: 4, at: 'rosts' },
  beachw:   { name: tr('Weststrand'), tier: 6, at: 'beachw' }, beache: { name: tr('Oststrand'), tier: 8, at: 'beache' }, pier: { name: tr('Neon-Pier'), tier: 10, at: 'pier' },
  goldpark: { name: tr('Goldpark'), tier: 13, at: 'goldpark' }, harbor: { name: tr('Hafen'), tier: 16, at: 'harbor' }, court: { name: tr('Syndikat-Vorhof'), tier: 20, at: 'court' },
  lodge:    { name: tr('Skidorf'), tier: 5, at: 'lodge' }, junglein: { name: tr('Dschungeltor'), tier: 9, at: 'junglein' }, hangar: { name: tr('Hangar-Vorfeld'), tier: 14, at: 'hangar' }, ignislab: { name: tr('Lavafeld'), tier: 18, at: 'ignislab' },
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
  lamp: { name: tr('Laterne'), v: 150, str: 4 }, palm: { name: tr('Palme'), v: 120, str: 7 }, tree: { name: tr('Baum'), v: 90, str: 6 }, bench: { name: tr('Bank'), v: 60, str: 3 }, umbrella: { name: tr('Sonnenschirm'), v: 50, str: 2 }, board: { name: tr('Infotafel'), v: 80, str: 4 },
  crystal: { name: tr('Neonkristall'), v: 120, str: 5 }, junk: { name: tr('Gerümpel'), v: 15, str: 3 }, play: { name: tr('Spielgerät'), v: 250, str: 5 }, barrier: { name: tr('Sperre'), v: 250, str: 8, evil: true }, post: { name: tr('Pfosten'), v: 250, str: 9 }, wheel: { name: tr('Riesenrad'), v: 80000, str: 15 },
  bin: { name: tr('Mülleimer'), v: 40, str: 3 }, hydrant: { name: tr('Hydrant'), v: 180, str: 5 }, planter: { name: tr('Pflanzkübel'), v: 90, str: 5 }, mailbox: { name: tr('Briefkasten'), v: 70, str: 4 }, signal: { name: tr('Ampel'), v: 400, str: 4 }, busstop: { name: tr('Haltestelle'), v: 900, str: 5 },
  piece: { name: tr('Bauteil'), v: 20, str: 5 },
  lot: { name: tr('Laden'), v: 6000, str: 12, cs: 1.3, fh: 4 },
  hedge: { name: tr('Hecke'), v: 200, str: 3, cs: 1.2, fh: 9 }, rail: { name: tr('Geländer'), v: 900, str: 5, cs: 2, fh: 9 }, fountain: { name: tr('Brunnen'), v: 3000, str: 12, cs: 1.15, fh: 9 },
  house: { name: tr('Haus'), v: 900, str: 9, cs: 1.1, fh: 3.4 }, villa: { name: 'Villa', v: 12000, str: 12, cs: 1.3, fh: 4.6 }, shop: { name: tr('Geschäft'), v: 8000, str: 12, cs: 1.3, fh: 4.4 }, tower: { name: tr('Hochhaus'), v: 12000, str: 15, cs: 1.45, fh: 4 }, deco: { name: tr('Strandhaus'), v: 10000, str: 13, cs: 1.45, fh: 3 },
  kiosk: { name: tr('Spielbude'), v: 1800, str: 8, cs: 1, fh: 4 }, lab: { name: tr('Labor'), v: 9000, str: 13, cs: 1.3, fh: 4 }, light: { name: tr('Leuchtturm'), v: 9000, str: 15, cs: 1, fh: 4 }, guard: { name: tr('Rettungsturm'), v: 600, str: 5, cs: 1, fh: 2 }, crate: { name: 'Container', v: 500, str: 8, cs: 0.9, fh: 3 },
  lodge: { name: tr('Hütte'), v: 1600, str: 8, cs: 1.1, fh: 4 }, terminal: { name: 'Terminal', v: 60000, str: 13, cs: 2, fh: 5.5 }, ctower: { name: 'Tower', v: 24000, str: 14, cs: 1.4, fh: 4 }, hangar: { name: 'Hangar', v: 14000, str: 10, cs: 1.7, fh: 5, span: 14 }, plane: { name: tr('Flugzeug'), v: 45000, str: 9, cs: 1.5, fh: 20, span: 12 }, tank: { name: tr('Treibstofftank'), v: 4000, str: 7, boom: true },
  synd: { name: tr('Syndikat-Turm'), v: 300000, str: 18, cs: 2.2, fh: 5, evil: true, lock: 'nova' },
};
export const RAM_COST = [900, 3500, 12000]; // Rammbock-Stufen
export const INSURE = [[1500, 30], [9000, 55], [40000, 80]]; // Preis, Deckung in %
export const WANTED = [400, 3000, 12000, 35000, 90000]; // Sachschaden je Fahndungsstern

export const BIZ = {
  ice:    { name: tr('Eisdiele Polar'), icon: '🍦', price: 1500, inc: 30, at: [-60, 138.4] },
  surf:   { name: tr('Surfshop Welle'), icon: '🏄', price: 4000, inc: 75, at: [-110, 138.4] },
  bar:    { name: tr('Strandbar Flamingo'), icon: '🍹', price: 9000, inc: 160, at: [40, 138.4] },
  hotel:  { name: 'Hotel Azur', icon: '🏨', price: 22000, inc: 370, at: [130, 138.4] },
  motel:  { name: tr('Motel Palme'), icon: '🌴', price: 14000, inc: 240, at: [-170, 138.4] },
  tv:     { name: tr('Sender Neon TV'), icon: '📺', price: 48000, inc: 760, at: [190, 138.4] },
  wheel:  { name: tr('Riesenrad'), icon: '🎡', price: 80000, inc: 1200, at: [62, 244] },
  yard:   { name: tr('Werft Volt'), icon: '⚓', price: 130000, inc: 1900, at: [-118, 372] },
  arena:  { name: tr('Volt-Arena'), icon: '🏟️', price: 220000, inc: 3100, at: [40, 316] },
  tower:  { name: tr('Syndikat-Turm'), icon: '👑', price: 600000, inc: 8000, at: [-12, 386], need: 'nova' },
};
export const bizCost = (k, l) => Math.round(BIZ[k].price * (l ? .45 * 1.42 ** l : 1) / 10) * 10; // l = aktuelle Stufe
export const bizIncome = (k, l) => Math.round(BIZ[k].inc * l * (1 + l * .08));

export const JOBS = {
  parcel: { name: tr('Paketbote'), icon: '📦', desc: tr('Zu Fuß oder mit Fahrzeug, ohne Zeitdruck'), lvl: 1 },
  taxi:   { name: 'Taxi', icon: '🚕', desc: tr('Fahrgäste abholen und ans Ziel bringen'), lvl: 1 },
  express:{ name: tr('Eilkurier'), icon: '⏱️', desc: tr('Guter Lohn, aber die Uhr läuft'), lvl: 2 },
  rush:   { name: tr('Crash-Rausch'), icon: '🧨', desc: tr('Eine Minute lang alles kurz und klein fahren. NEON TV zahlt für den Schaden'), lvl: 2 },
  demo:   { name: tr('Abrissfirma'), icon: '🏚️', desc: tr('Hochhäuser legal einreißen, Bulldozer inklusive. Schaden daneben kostet Lohn'), lvl: 3 },
  medic:  { name: tr('Rettungsdienst'), icon: '🚑', desc: tr('Patienten einsammeln und in die Klinik bringen'), lvl: 4 },
  fire:   { name: tr('Feuerwehr'), icon: '🔥', desc: tr('Brände löschen, bevor sie sich ausbreiten'), lvl: 5 },
  bounty: { name: tr('Kopfgeldjäger'), icon: '🎯', desc: tr('Flüchtige Fahrzeuge rammen oder beschießen'), lvl: 7 },
  guard:  { name: tr('Personenschutz'), icon: '🛡️', desc: tr('Halte Angreifer von einem VIP fern'), lvl: 9 },
};
export const jobRank = n => Math.min(10, 1 + Math.floor(n / 4));

export const FISH = [[tr('Neonsardine'), 20, 30], [tr('Glitzerhering'), 28, 24], [tr('Pixelbarsch'), 40, 18], [tr('Laserforelle'), 60, 14], [tr('Kabelaal'), 85, 10], [tr('Hologrammhai'), 160, 7], [tr('Discoqualle'), 130, 7], [tr('Turbotunfisch'), 220, 5], [tr('Goldkarpfen 4000'), 400, 3], [tr('Quantenkrake'), 650, 2], [tr('Sternenwal'), 1500, .7], [tr('Alter Turnschuh'), 1, 9]];

// Statistik -> Erfolge in drei Stufen
export const ACH = {
  km: [tr('Kilometerfresser'), '🛣️', [10, 80, 400], tr('km gefahren')], run: [tr('Gut zu Fuß'), '👟', [3, 20, 80], tr('km gelaufen')], jobs: [tr('Arbeitstier'), '💼', [5, 40, 150], tr('Jobs erledigt')],
  ko: [tr('Straßenheld'), '💥', [10, 150, 1000], tr('Gegner besiegt')], boss: [tr('Bossjäger'), '👹', [1, 10, 40], tr('Bosse besiegt')], wins: [tr('Rennlegende'), '🏁', [1, 12, 40], tr('Rennen gewonnen')],
  mates: [tr('Abrisstrupp'), '🤝', [3, 25, 100], tr('Team-Abrisse')], loot: [tr('Langfinger'), '💎', [3, 30, 150], tr('Wertsachen gestohlen')], escape: [tr('Unfassbar'), '🚨', [2, 20, 100], tr('Mal der Polizei entkommen')], give: ['Robin Hood', '🧡', [500, 20000, 100000], tr('$ gespendet')],
  build: [tr('Architekt'), '🏗️', [5, 80, 300], tr('Bauteile gesetzt')], fish: [tr('Anglerglück'), '🎣', [3, 40, 200], tr('Fische gefangen')], drift: [tr('Querfahrer'), '💨', [500, 10000, 60000], tr('Driftpunkte')],
  air: [tr('Überflieger'), '🪂', [5, 60, 300], tr('s Flugzeit bei Sprüngen')], near: [tr('Haarscharf'), '😱', [10, 150, 800], tr('knappe Überholmanöver')], dance: [tr('Tanzkönig'), '🕺', [1, 10, 40], tr('Tänze geschafft')],
  arcade: ['Highscore', '🕹️', [3, 25, 100], tr('Runden am Automaten')], pets: [tr('Tierfreund'), '🐾', [3, 40, 200], tr('Tiere gestreichelt')], cells: [tr('Sammler'), '🔋', [10, 200, 1000], tr('Energiezellen')],
  swim: [tr('Wasserratte'), '🏊', [.3, 3, 15], tr('km geschwommen')], dive: [tr('Schatztaucher'), '🤿', [2, 15, 80], tr('Truhen geborgen')], seen: [tr('Entdecker'), '🧭', [2, 4, 6], tr('Gebiete entdeckt')], team: [tr('Dreamteam'), '🫂', [2, 15, 60], tr('gemeinsame Runden geschafft')],
  event: [tr('Zur rechten Zeit'), '⚡', [2, 20, 80], tr('Stadtereignisse gemeistert')], earned: ['Tycoon', '💰', [5000, 200000, 3000000], tr('$ verdient')], heist: [tr('Meistercoup'), '🏦', [1, 5, 20], tr('Bankcoups')],
  smash: [tr('Abrissbirne'), '🧨', [25, 400, 3000], tr('Mal etwas zerlegt')], razed: [tr('Dem Erdboden gleich'), '🏚️', [1, 20, 120], tr('Gebäude eingerissen')], dmg: [tr('Millionenschaden'), '💸', [20000, 400000, 5000000], tr('$ Schaden')],
};
export const ACH_REWARD = [[250, 80], [2500, 500], [20000, 3000]];
// Laufende Ziele: [Statistik, Text, Menge auf Stufe 1, Zuwachs pro Stufe]
export const GOALS = [
  ['jobs', tr('Erledige # Jobs'), 2, .12], ['ko', tr('Besiege # Gegner'), 5, .8], ['wins', tr('Gewinne # Rennen'), 1, .05], ['cells', tr('Sammle # Energiezellen'), 6, .3], ['drift', tr('Sammle # Driftpunkte'), 250, 60], ['near', tr('Schaffe # knappe Überholmanöver'), 4, .5],
  ['smash', tr('Zerlege # Dinge'), 12, 1], ['razed', tr('Reiße # Gebäude ein'), 1, .06], ['fish', tr('Fange # Fische'), 2, .12], ['pets', tr('Streichle # Tiere'), 3, .1], ['loot', tr('Stiehl # Wertsachen'), 2, .12], ['give', tr('Spende # $ im Rostviertel'), 100, 90], ['event', tr('Meistere # Stadtereignisse'), 1, .06], ['km', tr('Fahre # km'), 3, .25], ['build', tr('Setze # Bauteile'), 4, .2], ['arcade', tr('Spiele # Runden am Automaten'), 1, .06], ['dance', tr('Schaffe # Tänze'), 1, .05], ['air', tr('Sammle # s Flugzeit mit Sprüngen'), 3, .3],
];
const ONE = { jobs: tr('Erledige einen Job'), ko: tr('Besiege einen Gegner'), wins: tr('Gewinne ein Rennen'), razed: tr('Reiße ein Gebäude ein'), fish: tr('Fange einen Fisch'), pets: tr('Streichle ein Tier'), loot: tr('Stiehl eine Wertsache'), event: tr('Meistere ein Stadtereignis'), arcade: tr('Spiele eine Runde am Automaten'), dance: tr('Schaffe einen Tanz') };
export const goalText = (G, n) => (n === 1 && ONE[G[0]]) || G[1].replace('#', num(n));
export const goalReward = l => ({ money: 150 + l * l * 6 + l * 60, xp: 60 + l * 22 });

export const TUTORIAL = [
  { t: tr('Lauf zum leuchtenden Kristall'), at: [0, 146], r: 3, pay: 50 },
  { t: tr('Steig in das Auto am Straßenrand'), test: 'car', at: [14, 134.6], pay: 100 },
  { t: tr('Fahr zum Brunnen in der Stadtmitte'), at: [18, 15], r: 12, pay: 150 },
  { t: tr('Sprich mit Mira am Brunnen und starte ihre erste Mission'), test: 'mission', at: [8, 3], pay: 200 },
  { t: tr('Kaufe einen Blaster bei BLASTER & CO'), test: 'weapon', at: 'shop:guns', pay: 250 },
  { t: tr('Erreiche Stufe 3 (Jobs, Rennen und Missionen geben XP)'), test: 'level', pay: 300 },
  { t: tr('Verteile deinen Skillpunkt im Handy'), test: 'skill', pay: 300 },
];
export const HATS = { none: [tr('Kein Hut'), 0], cap: [tr('Kappe'), 150], shades: [tr('Neonbrille'), 300], mohawk: [tr('Irokese'), 600], helmet: [tr('Astrohelm'), 2500], horns: [tr('Hörner'), 4000], halo: [tr('Heiligenschein'), -1], crown: [tr('Krone von NEON CITY'), -1], phones: [tr('Kopfhörer'), 500], ears: [tr('Katzenohren'), 750], cowboy: [tr('Cowboyhut'), 1200], tophat: [tr('Zylinder'), 1800] };
export const SHOPS_BUFF = [['Hyperburger', tr('Volles Leben'), 30, 'hp'], [tr('Plasma-Shake'), tr('60 s lang doppeltes Nitro'), 80, 'nitro'], [tr('Power-Bowl'), tr('90 s lang +50 % Schaden'), 160, 'power'], [tr('Glückskeks'), tr('3 min lang +50 % XP'), 300, 'xp']];

// Schanzen in den neuen Gebieten: x, z, Richtung, Breite, Länge, Höhe, Fußhöhe
export const JUMPS = [[4, -401, 0, 8, 10, 3.4, 32], [-70, -298, 0, 8, 10, 3, 8], [560, -40, 0, 12, 14, 4.6, 0], [560, -100, 2, 12, 14, 4.6, 0], [-600, 20, 0, 8, 12, 4, 0], [-600, -80, 2, 8, 12, 4, 0], [-350, 90, 0, 8, 11, 3.6, 0], [300, 560, 0, 8, 12, 4, 0], [300, 590, 2, 8, 12, 4, 0], [470, 640, 1, 8, 12, 4.4, 0]];
// Rampen: x, z, Richtung (0:+z 1:+x 2:-z 3:-x), Breite, Länge, Höhe
export const RAMPS = [[-190, 172, 1, 6, 10, 3], [-75, 172, 1, 6, 10, 3], [115, 172, 1, 6, 10, 3.4], [215, 172, 3, 6, 10, 3], [239.5, 60, 2, 6, 11, 3.6], [239.5, -60, 0, 6, 11, 3.6], [-239.5, 60, 2, 6, 11, 3.6], [-239.5, -60, 0, 6, 11, 3.6], [-100, -139.5, 1, 6, 11, 3.6], [100, -139.5, 3, 6, 11, 3.6], [-88, 310, 0, 8, 12, 4.4], [-70, 345, 3, 8, 12, 4], [-110, 345, 2, 8, 12, 5]];
