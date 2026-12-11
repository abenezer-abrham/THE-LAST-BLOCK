/**
 * Victory and Game Over summary screens (Section 3.4, 3.5).
 */
export class MissionResults {
  constructor({ onRetry, onMainMenu }) {
    this.root = document.getElementById('results-modal');
    this.title = document.getElementById('results-title');
    this.body = document.getElementById('results-body');
    document.getElementById('btn-results-retry').addEventListener('click', () => onRetry());
    document.getElementById('btn-results-menu').addEventListener('click', () => onMainMenu());
  }

  showVictory(results) {
    this.title.textContent = 'MISSION COMPLETED — EXTRACTED';
    this.title.className = 'victory-title';
    const mins = Math.floor(results.timeTakenSec / 60);
    const secs = Math.floor(results.timeTakenSec % 60).toString().padStart(2, '0');
    const objLines = results.objectives
      .map((o) => `<li>${o.name}: ${o.current}/${o.required}</li>`)
      .join('');
    this.body.innerHTML = `
      <ul class="results-list">${objLines}</ul>
      <p>Zombies defeated: <strong>${results.zombiesDefeated}</strong></p>
      <p>Damage received: <strong>${results.damageReceived}</strong></p>
      <p>Time taken: <strong>${mins}:${secs}</strong></p>
    `;
    this.root.classList.remove('hidden');
  }

  showGameOver() {
    this.title.textContent = 'YOU DIED';
    this.title.className = 'gameover-title';
    this.body.innerHTML = `<p>You succumbed to the infected in the district.</p>`;
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }
}
