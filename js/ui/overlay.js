// ui/overlay.js — overlay open/close
import { setDragging } from '../input.js';
import { keys } from '../player.js';

// ---------- overlays ----------
export let uiOpen = null;
export function setUiOpen(v) { uiOpen = v; }
export function showOverlay(id) { uiOpen = id; document.querySelectorAll('.ovl').forEach(o => o.classList.toggle('show', o.id === id)); setDragging(false); for (const k in keys) keys[k] = false; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } }
export function closeOverlay() { uiOpen = null; document.querySelectorAll('.ovl').forEach(o => o.classList.remove('show')); }
