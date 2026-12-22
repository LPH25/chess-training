// Keeps the progress in this browser.
import { newState, readBackup } from './engine.js';

const KEY = 'chess-training-progress';

export function loadProgress() {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (text === null) return { state: newState(), damaged: false };
  try { return { state: readBackup(text, new Date()), damaged: false }; } catch {
    try { localStorage.setItem(`${KEY}-damaged`, text); } catch { /* nothing more to do */ }
    return { state: newState(), damaged: true };
  }
}
export function saveProgress(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
