import { Game } from './game.js';

const container = document.getElementById('scene-container');
const game = new Game(container);
game.initialize();

window.__GAME__ = game;
