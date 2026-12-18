// main.js — entry point: runs every module's one-time setup in the original start-up order, then shows the start screen
import { init as goodsInit } from './goods.js';
import { init as controlsInit } from './controls.js';
import { init as hudInit } from './ui/hud.js';
import { init as sceneInit } from './world/scene.js';
import { init as productsInit } from './products.js';
import { init as storeInit } from './world/store.js';
import { init as viewmodelInit } from './viewmodel.js';
import { init as fxInit } from './fx.js';
import { init as customersInit } from './customers.js';
import { init as physicsInit } from './physics.js';
import { init as streetInit } from './world/street.js';
import { init as rivalInit } from './rival.js';
import { init as saveInit } from './save.js';
import { init as playerInit } from './player.js';
import { init as inputInit } from './input.js';
import { init as tutorialInit } from './ui/tutorial.js';
import { init as loopInit } from './loop.js';
import { init as touchInit } from './touch.js';
import { init as wiringInit } from './ui/wiring.js';
import { initLanguage } from './ui/language.js';
import { init as startInit } from './ui/start.js';
import { loop } from './loop.js';
import { v09World } from './shop/upgrades.js';
import { G, newStats, setS } from './state.js';
import { showOverlay } from './ui/overlay.js';
import { continueGame, newGame } from './ui/start.js';
import { camera } from './world/scene.js';
import { v5Init } from './world/street.js';

// Order matters: modules only declare things at top level; their one-time setup runs here in the
// same order the old single-file build executed it (scene before products before the store, street after the rival, ...).
goodsInit();
controlsInit();
hudInit();
sceneInit();
productsInit();
storeInit();
viewmodelInit();
fxInit();
customersInit();
physicsInit();
streetInit();
rivalInit();
saveInit();
v5Init(); v09World();
playerInit();
inputInit();
tutorialInit();
loopInit();
camera.position.set(1.5, 1.62, 4.6);
requestAnimationFrame(loop);
touchInit();
wiringInit();
startInit();
initLanguage();
// fresh stats, start screen, and the 重来 / 读档 shortcut used after a game-over reload
setS(newStats()); G.goals = [];
showOverlay('start');
{ let boot = null; try { boot = sessionStorage.getItem('cm_boot'); sessionStorage.removeItem('cm_boot'); } catch (e) { }
  if (boot === 'new') newGame(); else if (boot === 'load') continueGame(); }
