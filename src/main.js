import { Game } from './game.js';
import { cleanCode } from './net.js';
import { claimRoom } from './room.js';
// Eigener Einladungslink: erst den Raum vom anderen Tab übernehmen, dann den frischen Spielstand laden
claimRoom(cleanCode(new URLSearchParams(location.search).get('raum'))).then(room => {
  const game = new Game(room);
  window.neon = game; // praktisch zum Testen in der Konsole
  let last = performance.now();
  function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame(dt); }
  requestAnimationFrame(frame);
});
