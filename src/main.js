import { Game } from './game.js';
const game = new Game();
window.neon = game; // praktisch zum Testen in der Konsole
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame(dt); }
requestAnimationFrame(frame);
