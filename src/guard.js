// Защита игрового цикла: Phaser после необработанной ошибки больше не запрашивает кадры, и игра замирает.
const KEY = 'asheron-errs';
const seen = {};
export function logError(e) {
  const m = String(e?.stack || e).slice(0, 700), id = m.slice(0, 120);
  if (seen[id]) { seen[id]++; return; } // одна и та же ошибка каждый кадр — пишем один раз
  seen[id] = 1; console.error('[Ашерон]', e);
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); a.push({ t: Date.now(), m }); localStorage.setItem(KEY, JSON.stringify(a.slice(-8))); } catch (x) { /* нет хранилища */ }
}
export function guardLoop(game) {
  const raf = game.loop.raf, start = raf.start;
  const wrap = (fn) => (t) => { try { fn(t); } catch (e) { logError(e); } };
  raf.start = function (cb, ...rest) { return start.call(this, wrap(cb), ...rest); };
  if (raf.callback) raf.callback = wrap(raf.callback);
}
