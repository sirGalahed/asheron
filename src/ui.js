import { CLASS_BUFF } from './buffs.js';
// DOM-интерфейс в духе Diablo.
import { CLASSES, CLASS_IDS, MAX_RANK, MAX_EXT } from './classes.js';
import { RARITY, SLOTS, SLOT_NAMES, slotName, classSlots, AFFIX, UNIQUE_BY_ID, EPOCH_BY_ID, STYLES, STYLE_NAMES } from './items.js';
import { BIOMES, SECRETS, diffName, DIFFS, MAX_DIFF, CAMP, VICTORY_TEXT, CAMPAIGNS } from './world.js';
import { LOCKED, unlock, rewardOf } from './unlocks.js';
import { LORE } from './menu.js';
import { randomName, cleanName } from './names.js';
import { perksFor } from './perks.js';
import { NET, sendChat, player, savePlayer, arenaSend } from './net.js';
import { localBoard } from './arena.js';
import { pickAllowed, num, H, bus, stats, learnedSkills, skillIds, skillDefOf, canRank, canExt, canPerk, respec, respecRefund, spentPoints, equip, unequip, repairCost, refreshShop, save, BAG_SIZE, sellPrice, canEquip, cantWhy, offence, defence, xpNeed } from './state.js';
import { itemIcon, skillIcon, ART } from './tex.js';
import { G } from './game.js';
import { toggleSound, soundOn, toggleMusic, musicOnNow, sfx } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let modal = null, pendingLevelUps = 0, selected = null, slotPick = null;
let shopTab = 'buy';
let sellKeep = { 3: true, 4: true, 5: true }; // какие грейды не продавать «всем»
let dropArm = false;

export function initUI() {
  // растровые значки для крестиков закрытия и кубика имени (через CSS-переменные)
  ['ui_close', 'ui_dice'].forEach((k) => { if (ART()[k]) document.documentElement.style.setProperty(`--${k.replace('_', '-')}`, `url(${ART()[k]})`); });
  const hud = $('#hud');
  hud.innerHTML = `
    <div class="orb hp"><i class="neck"></i><div class="liq"><div class="fill"><i class="wave"></i><i class="b b1"></i><i class="b b2"></i><i class="b b3"></i><i class="b b4"></i><i class="b b5"></i><i class="b b6"></i></div></div><div class="glass"></div><i class="ring"></i><span class="val"></span><b class="pot" title="Зелья лечения"></b></div>
    <div class="mid">
      <div class="xp"><i></i><span></span></div><b class="lvlb" title="Уровень героя"></b><div id="stk"><i></i><b>0</b><span></span></div>
      <div class="bar">${[0, 1, 2, 3, 4].map((i) => `<button class="slot" data-slot="${i}"><img alt=""><i class="cd"></i><em>${i + 1}</em></button>`).join('')}</div>
      <div class="btns">
        <button id="b-char" class="ib" title="Персонаж (C)" aria-label="Персонаж"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="10" r="5" fill="currentColor"/><path d="M6 28c0-6 4-10 10-10s10 4 10 10z" fill="currentColor"/></svg></button>
        <button id="b-inv" class="ib" title="Сумка (I)" aria-label="Сумка"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 10c0-4 2-6 5-6s5 2 5 6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M6 12h20l-2 15H8z" fill="currentColor" opacity=".9"/><path d="M6 12h20" stroke="#2a1a0a" stroke-width="1.5"/><rect x="13" y="16" width="6" height="5" rx="1" fill="#2a1a0a"/></svg></button>
        <button id="b-sk" class="ib" title="Навыки (K)" aria-label="Навыки"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="9" r="4" fill="currentColor"/><circle cx="8" cy="23" r="4" fill="currentColor"/><circle cx="24" cy="23" r="4" fill="currentColor"/><path d="M16 13v4M16 17l-6 3M16 17l6 3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg></button>
        <button id="b-plus" class="plus" title="Есть очки навыков" hidden>+</button>
        <button id="b-mus" class="ib" title="Музыка" aria-label="Музыка">♪</button>
        <button id="b-snd" class="ib" title="Звуки" aria-label="Звуки"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 22V8l13-3v14" fill="none" stroke="currentColor" stroke-width="2.6"/><ellipse cx="9" cy="22" rx="4" ry="3.2" fill="currentColor"/><ellipse cx="22" cy="19" rx="4" ry="3.2" fill="currentColor"/></svg></button>
        <button id="b-tp" class="ib" title="Портал в деревню (T)" aria-label="Портал в деревню"><svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="25" rx="11" ry="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10 25V12a6 6 0 0 1 12 0v13" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16 8v12M12 14h8" stroke="currentColor" stroke-width="2"/></svg></button>
        <button id="b-chat" class="ib" title="Чат (Enter)" aria-label="Чат"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 7h22v14H14l-6 5v-5H5z" fill="currentColor"/><path d="M10 12h12M10 16h8" stroke="#2a1a0a" stroke-width="2"/></svg></button>
        <button id="b-menu" class="ib" title="Главное меню" aria-label="Главное меню"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 5h13v22H7z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M20 5l6 3v19l-6-3" fill="currentColor" opacity=".85"/><circle cx="17" cy="16" r="1.6" fill="currentColor"/></svg></button>
      </div>
    </div>
    <div class="orb mp"><i class="neck"></i><div class="liq"><div class="fill"><i class="wave"></i><i class="b b1"></i><i class="b b2"></i><i class="b b3"></i><i class="b b4"></i><i class="b b5"></i><i class="b b6"></i></div></div><div class="glass"></div><i class="ring"></i><span class="val"></span><b class="pot" title="Зелья маны"></b></div>`;
  $('#b-char').onclick = () => openCharacter();
  $('#b-inv').onclick = () => openInventory();
  $('#b-sk').onclick = () => openSkills();
  $('#b-plus').onclick = () => openSkills();
  // растровые значки кнопок панели
  [['b-char', 'ui_char'], ['b-inv', 'ui_bag'], ['b-sk', 'ui_tree'], ['b-mus', 'ui_music'], ['b-snd', 'ui_sfx'], ['b-tp', 'ui_tp'], ['b-menu', 'ui_menu'], ['b-chat', 'ui_chat'], ['b-plus', 'ui_plus']].forEach(([id, k]) => {
    const b = document.getElementById(id); if (b && ART()[k]) { b.innerHTML = `<img src="${ART()[k]}" alt="">`; b.classList.add('rast'); }
  });
  // низкий экран (телефон лёжа): кнопки уезжают наверх, чтобы не закрывать бой
  const btns = $('#hud .btns'), home = btns.parentElement;
  const placeBtns = () => {
    const low = innerWidth > innerHeight && innerHeight < 560;
    if (low && btns.parentElement !== document.body) { document.body.appendChild(btns); btns.classList.add('topbtns'); }
    if (!low && btns.parentElement !== home) { home.appendChild(btns); btns.classList.remove('topbtns'); }
  };
  placeBtns(); addEventListener('resize', placeBtns); addEventListener('orientationchange', () => setTimeout(placeBtns, 150));
  const snd = $('#b-snd'); snd.classList.toggle('off', !soundOn()); snd.onclick = () => snd.classList.toggle('off', !toggleSound());
  const mus = $('#b-mus'); mus.classList.toggle('off', !musicOnNow()); mus.onclick = () => mus.classList.toggle('off', !toggleMusic());
  hud.querySelectorAll('.slot').forEach((b) => (b.onclick = () => openSkills()));
  $('#prompt').onclick = () => G.scene?.tryInteract();
  $('#b-chat').onclick = () => openChat();
  $('#b-tp').onclick = () => G.scene?.townPortal();
  $('#b-menu').onclick = () => window.__toMenu?.();
  initChat();
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT') return;
    if (e.key === 'Enter' && !modal && G.scene && $('#title').hidden) { e.preventDefault(); return openChat(); }
    if (e.key === 'Escape') return close();
    if (!G.scene || !$('#title').hidden) return;
    const k = e.key.toLowerCase();
    if (k === 'i' || k === 'ш') modal === 'inv' ? close() : openInventory();
    if (k === 'k' || k === 'л') modal === 'skills' ? close() : openSkills();
    if (k === 'c' || k === 'с') modal === 'char' ? close() : openCharacter();
  });
  bus.on('hud', renderHud);
  bus.on('levelup', () => { if (learnedSkills().length < 5 && !H.s.freeLearn) { pendingLevelUps++; if (!modal) showLevelUp(); } });
  bus.on('dialog', openDialog);
  bus.on('shop', () => { shopTab = 'buy'; selected = null; openShop(); });
  bus.on('smith', () => openSmith());
  bus.on('waypoint', () => openWaypoint());
  bus.on('statue', () => openStatue());
  bus.on('toast', toast);
  // золотые звёзды арены — в правом верхнем углу
  const drawStars = () => {
    let el = document.getElementById('stars');
    if (!el) { el = document.createElement('div'); el.id = 'stars'; document.getElementById('online')?.after(el) || document.body.appendChild(el); }
    const n = H.s?.stars || 0; el.hidden = !H.s;
    el.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('');
    el.title = `Золотые звёзды арены: ${n} из 5`;
  };
  bus.on('stars', drawStars); bus.on('ready', drawStars); setTimeout(drawStars, 0);
  bus.on('ar_top', (d) => { if (modal === 'arenatop') openArenaTop(null, d); });
  bus.on('death', showDeath);
  bus.on('victory', () => { const id = rewardOf(CAMP); if (id && unlock(id)) showUnlock(id, showVictory); else showVictory(); });
  bus.on('boss', (e) => { const b = $('#boss'); b.hidden = !e; if (e) { G.bossRef = e; b.querySelector('span').textContent = e.def.name; } });
  bus.on('bag', () => { if (modal === 'inv') openInventory(); });
  bus.on('gear', () => { if (modal === 'inv') openInventory(); });
}

const sdef = (id) => skillDefOf(id);

// ---------- HUD ----------
function renderHud(d) {
  const set = (sel, frac, txt) => { const o = $(sel); o.querySelector('.fill').style.height = `${Math.max(0, Math.min(1, frac)) * 100}%`; o.querySelector('.val').textContent = txt; };
  set('.orb.hp', d.hp / d.maxHp, `${Math.ceil(d.hp)} / ${d.maxHp}`);
  set('.orb.mp', d.mana / d.maxMana, `${Math.floor(d.mana)} / ${d.maxMana}`);
  $('.orb.hp .pot').textContent = d.potions.hp;
  $('.orb.mp .pot').textContent = d.potions.mana;
  $('.xp i').style.width = `${(d.xp / d.need) * 100}%`;
  $('.xp span').textContent = `${d.xp} / ${d.need}`;
  $('.lvlb').textContent = d.level;
  if (d.stk) {
    const k = $('#stk'), B = CLASS_BUFF[H.s.cls];
    if (k.dataset.cls !== H.s.cls) { k.dataset.cls = H.s.cls; k.style.setProperty('--c', B.col); k.querySelector('span').textContent = B.n; k.title = `${B.n}. ${B.d} Максимум ${B.max}. Спадает вне боя.`; }
    k.querySelector('b').textContent = d.stk.n;
    k.style.setProperty('--p', `${(d.stk.v / d.stk.max) * 100}%`);
    k.classList.toggle('on', d.stk.n > 0); k.classList.toggle('full', d.stk.n >= d.stk.max); k.classList.toggle('fade', d.stk.idle > 4);
  }
  document.querySelectorAll('#hud .slot').forEach((b, i) => {
    const c = d.cds[i], im = b.querySelector('img');
    if (!c) { im.removeAttribute('src'); b.classList.add('empty'); b.querySelector('.cd').style.height = '0'; return; }
    b.classList.remove('empty');
    const src = skillIcon(c.id, sdef(c.id).color);
    if (im.getAttribute('src') !== src) im.src = src;
    b.querySelector('.cd').style.height = `${(c.left / c.cd) * 100}%`;
    b.classList.toggle('nomana', c.nomana);
    b.title = sdef(c.id).name;
  });
  // навыки: при свободных очках значок меняется на плюс (отдельной кнопки больше нет)
  { const sk = $('#b-sk'), pl = d.points > 0; $('#b-plus').hidden = true;
    if (sk.dataset.plus !== String(pl)) { sk.dataset.plus = String(pl); sk.classList.toggle('pts', pl); sk.title = pl ? `Навыки: свободных очков — ${d.points} (K)` : 'Навыки (K)'; const im = sk.querySelector('img'); const k = pl ? 'ui_plus' : 'ui_tree'; if (im && ART()[k]) im.src = ART()[k]; } }
  $('#top .zone').textContent = `Ур. героя ${d.level} · ${d.zone} · ${d.diff || 'Обычная'}`;
  const gEl = $('#top .gold');
  if (ART().ui_gold) { if (!gEl.firstElementChild) gEl.innerHTML = `<img src="${ART().ui_gold}" alt=""><span></span>`; const n = String(d.gold); if (gEl.lastChild.textContent !== n) gEl.lastChild.textContent = n; }
  else gEl.textContent = `${d.gold} зол.`;
  $('#top .buffs').textContent = [d.buff ? 'Усиление' : '', d.guard ? 'Щит' : '', d.minions ? `Скелеты: ${d.minions}` : ''].filter(Boolean).join(' · ');
  const p = $('#prompt');
  if (d.prompt && !modal) { p.hidden = false; p.textContent = `↑  ${d.prompt}`; } else p.hidden = true;
  const b = $('#boss');
  if (!b.hidden && G.bossRef) b.querySelector('i').style.width = `${Math.max(0, G.bossRef.hp / G.bossRef.maxHp) * 100}%`;
}

// ---------- персонаж ----------
function openCharacter() {
  const s = H.s, st = stats(), C = CLASSES[s.cls], B = CLASS_BUFF[s.cls] || {}, L = LOCKED[s.cls];
  const pct = (v) => `${Math.round(v * 100)}%`, n = (v) => Math.round(v).toLocaleString('ru-RU');
  const avg = ((st.min + st.max) / 2) * st.dmgMul;
  const row = (k, v) => `<div><span>${esc(k)}</span><b>${v}</b></div>`;
  const sec = (h, rows) => `<section><h4>${esc(h)}</h4>${rows.join('')}</section>`;
  const eq = SLOTS.filter((sl) => s.equip[sl]).map((sl) => { const it = s.equip[sl]; return `<div><span>${esc(slotName(sl, CLASSES[H.s.cls]))}</span><b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b></div>`; });
  const learned = learnedSkills().map((id) => `${esc(CLASSES[s.cls].skills[id].name)} ${s.skills[id].r}`).join(', ') || '—';
  const camp = s.camp || 1, bosses = (s.bosses || []).length;
  open('char', `
    <header><h2>${esc(s.name || 'Герой')}</h2></header>
    <div class="charv">
      <div class="charimg"><img src="img/cls_${s.cls}.jpg" alt=""></div>
      <div class="charinfo">
        <h3>${esc(C.name)} · ур. ${s.level}</h3>
        <p class="ctag">${esc(C.desc)}</p>
        <p class="clore">${esc(LORE[s.cls] || L?.lore || '')}</p>
        <p class="cbuff"><b>${esc(B.n || '')}</b> — ${esc(B.d || '')}</p>
      </div>
    </div>
    <div class="cstats">
      ${sec('Развитие', [row('Уровень', s.level), row('Опыт', `${n(s.xp)} / ${n(xpNeed(s.level))}`), row('Свободные очки навыков', s.points || 0), row('Золото', n(s.gold)), row('Сложность', esc(diffName(s.diff || 0)))])}
      ${sec('Жизнь и мана', [row('Здоровье', `${n(s.hp)} / ${n(st.maxHp)}`), row('Мана', `${n(s.mana)} / ${n(st.maxMana)}`), row('Восстановление здоровья', `${st.hpRegen.toFixed(1)}/с`), row('Восстановление маны', `${st.manaRegen.toFixed(1)}/с`), row('Зелья здоровья / маны', `${s.potions?.hp ?? 0} / ${s.potions?.mana ?? 0}`)])}
      ${sec('Атака', [row('Урон оружия', `${num(st.min)}–${num(st.max)}`), row('Бонус к урону', `+${pct(st.dmgMul - 1)}`), row('Средний удар', num(avg)), row('Шанс крита', pct(st.crit)), row('Ускорение перезарядки', pct(st.cdr)), row('Вампиризм', pct(st.leech))])}
      ${sec('Защита', [row('Броня', num(st.armor)), row('Сопротивление урону', pct(st.res)), row('Шипы', st.thorns ? pct(st.thorns) : '—'), row('Скорость бега', pct(st.speed))])}
      ${sec('Путь', [row('Кампания', esc(CAMPAIGNS.find((c) => c.id === camp)?.name || '')), row('Боссов повержено', `${bosses} / 5`), row('Записи найдено', `${(s.pages || []).length} / ${SECRETS.length}`), row('Звёзды арены', `${s.stars || 0} / 5`)])}
      ${sec('Снаряжение', eq.length ? eq : [row('—', 'ничего не надето')])}
      ${sec('Навыки', [`<p class="hint">${learned}</p>`])}
    </div>`, 'charm');
}

// ---------- окна ----------
const NOCLOSE = ['levelup', 'death', 'classes', 'victory'];
function open(name, html, cls = '') {
  if (!modal) sfx.ui();
  modal = name; G.paused = true;
  const m = $('#modal');
  m.hidden = false; m.className = cls;
  m.innerHTML = `<div class="panel">${html}</div>`;
  // у всех закрываемых окон: крестик сверху, «Готово» снизу и закрытие тапом мимо окна
  if (!NOCLOSE.includes(name)) {
    const panel = m.firstChild;
    let hdr = panel.querySelector(':scope > header');
    if (!hdr) { hdr = document.createElement('header'); panel.prepend(hdr); }
    hdr.querySelectorAll('button.xx').forEach((b) => (b.className = 'x'));
    if (!hdr.querySelector('[data-close]')) hdr.insertAdjacentHTML('beforeend', '<button data-close class="x" aria-label="Закрыть">✕</button>');
    // «Готово» добавляем, только если своей такой кнопки в окне нет
    if (![...panel.querySelectorAll('button')].some((b) => /Готово/.test(b.textContent))) panel.insertAdjacentHTML('beforeend', '<div class="done-row"><button data-close class="done">Готово</button></div>');
  }
  m.onpointerdown = (ev) => { m.downOut = ev.target === m; };
  m.onclick = (ev) => { if (ev.target === m && m.downOut && !NOCLOSE.includes(modal)) close(); };
  m.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
  return m;
}
export function close() {
  if (NOCLOSE.includes(modal)) return;
  modal = null; selected = null; slotPick = null;
  $('#modal').hidden = true;
  G.scene?.cameras.main.setFollowOffset(-60, 0);
  G.paused = false;
  save();
  if (pendingLevelUps > 0 && learnedSkills().length < 5 && !H.s.freeLearn) showLevelUp();
}
function forceClose() { modal = null; $('#modal').hidden = true; G.paused = false; }
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  const box = $('#toasts');
  while (box.children.length > 2) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3800);
}

// ---------- выбор класса ----------
export function showClassSelect(onPick) {
  let cur = 'barbarian';
  let name = player.name || '';
  let auto = !name;
  const draw = () => {
    if (auto) name = randomName(cur);
    const C = CLASSES[cur];
    const portrait = (id) => ART()[`hero_${id}`] ? `<img src="${ART()[`hero_${id}`]}" alt="">` : `<span class="glyph">${CLASSES[id].name[0]}</span>`;
    const m = open('classes', `
      <h2>Выберите героя</h2>
      <div class="namebox"><label for="hname">Имя</label><input id="hname" maxlength="24" autocomplete="off" spellcheck="false"><button id="rname" title="Придумать имя" aria-label="Придумать имя">🎲</button></div>
      <div class="classes">${CLASS_IDS.map((id) => `<button class="cl ${id === cur ? 'on' : ''}" data-c="${id}">${portrait(id)}<b>${CLASSES[id].name}</b></button>`).join('')}</div>
      <div class="cdesc">
        <div><h3>${C.name}</h3><p>${C.desc}</p>
          <p class="cst">Здоровье <b>${C.hp}</b> · Мана <b>${C.mana}</b> · Оружие: ${C.weapons.map((w) => ({ axe: 'топоры', sword: 'мечи', mace: 'булавы', bow: 'луки', spear: 'копья', staff: 'посохи', wand: 'жезлы', dagger: 'кинжалы' }[w])).join(', ')}${C.shield ? ', щит' : ''}</p></div>
        <div class="cskills">${Object.entries(C.skills).map(([id, s]) => `<span title="${esc(s.desc)}"><img src="${skillIcon(id, s.color)}" alt="">${s.name}</span>`).join('')}</div>
      </div>
      <footer><span class="hint">Первый навык — «${C.skills[C.start].name}». Остальные откроются с уровнями.</span><button id="go">Начать путь</button></footer>`, 'wide center');
    const inp = $('#hname', m); inp.value = name;
    inp.oninput = () => { name = inp.value; auto = false; };
    $('#rname', m).onclick = () => { auto = true; draw(); };
    m.querySelectorAll('.cl').forEach((b) => (b.onclick = () => { cur = b.dataset.c; draw(); }));
    $('#go', m).onclick = () => { const nm = cleanName(name) || randomName(cur); savePlayer({ name: nm }); forceClose(); onPick(cur, nm); };
  };
  draw();
}

// ---------- повышение уровня ----------
function showLevelUp() {
  const avail = skillIds().filter((id) => H.s.skills[id].r === 0);
  if (!avail.length) { pendingLevelUps = 0; return; }
  const pick2 = avail.sort(() => Math.random() - 0.5).slice(0, 2);
  const m = open('levelup', `
    <h2>Новый уровень</h2>
    <p class="sub">Выберите навык. Он встанет на панель и будет срабатывать сам, когда враг окажется в зоне досягаемости.</p>
    <div class="choices">${pick2.map((id) => `
      <button class="choice" data-id="${id}"><img src="${skillIcon(id, sdef(id).color)}" alt=""><b>${sdef(id).name}</b><span>${sdef(id).desc}</span><small>${statLine(id, { r: 1, e: [0, 0, 0] })}</small></button>`).join('')}</div>`, 'center');
  m.querySelectorAll('.choice').forEach((b) => (b.onclick = () => {
    const id = b.dataset.id;
    H.s.skills[id].r = 1;
    const i = H.s.bar.indexOf(null);
    if (i >= 0) H.s.bar[i] = id;
    pendingLevelUps--;
    forceClose();
    toast(`Новый навык: ${sdef(id).name}`);
    if (pendingLevelUps > 0 && learnedSkills().length < 5 && !H.s.freeLearn) showLevelUp();
    save();
  }));
}

function statLine(id, k) {
  const s = sdef(id).stats(Math.max(1, k.r), k.e);
  const parts = [];
  if (s.mult) parts.push(`урон ×${s.mult.toFixed(2)}`);
  if (s.buff) parts.push(`+${Math.round(s.buff * 100)}% урона, ${s.dur} с`);
  if (s.absorb) parts.push(`щит ${Math.round(s.absorb * 100)}% здоровья`);
  if (s.heal && !s.absorb) parts.push(`лечение ${Math.round(s.heal * 100)}%`);
  if (s.vuln) parts.push(`уязвимость +${Math.round(s.vuln * 100)}%`);
  if (s.max) parts.push(`скелетов до ${s.max}`);
  if (s.range < 5000) parts.push(`дальность ${Math.round(s.range)}`);
  parts.push(`перезарядка ${s.cd.toFixed(1)} с`);
  if (s.mana) parts.push(`мана ${s.mana}`);
  return parts.join(' · ');
}

// ---------- дерево навыков ----------
let respecArm = false;
export function openSkills() {
  const s = H.s, learned = learnedSkills().length;
  const canLearn = (id) => !s.skills[id].r && (learned >= 5 || s.freeLearn) && s.points > 0;
  const card = (id) => {
    const k = s.skills[id], d = sdef(id), has = k.r > 0;
    k.p ||= [null, null, null];
    const exts = d.exts.map(([nm, t], i) => {
      const full = k.e[i] >= MAX_EXT, chosen = k.p[i];
      const perks = full ? perksFor(d.exts[i]).map((P, j) => {
        const st = chosen === j ? 'taken' : chosen === 0 || chosen === 1 ? 'barred' : canPerk(id, i) ? 'open' : 'wait';
        // перк: нажатие на карточку. Первый выбор стоит очко, смена выбора — бесплатно
        const can = st === 'taken' || st === 'barred' || st === 'open';
        return `<button class="perk2 ${st}" data-perk="${id}:${i}:${j}" ${can ? '' : 'disabled'} title="${st === 'open' ? 'Выбрать перк (1 очко)' : st === 'taken' ? 'Перк выбран' : st === 'barred' ? 'Нажмите, чтобы выбрать этот перк вместо другого (бесплатно)' : 'Нужно очко навыков'}"><b>${esc(P.n)}</b><span>${esc(P.d)}</span></button>`;
      }).join('') : '';
      return `<div class="ext ${full ? 'full' : ''}"><div class="eh"><b>${esc(nm)}</b>${pips(k.e[i], MAX_EXT)}${has && k.e[i] < MAX_EXT ? `<button class="up" data-ext="${id}:${i}" ${canExt(id, i) ? '' : 'disabled'} aria-label="Улучшить">+</button>` : ''}</div>
        <p>${esc(t)}</p>${full ? `<div class="perks"><small>Перк: выберите один (1 очко). Сменить можно в любой момент бесплатно</small>${perks}</div>` : ''}</div>`;
    }).join('');
    return `<div class="sk ${has ? '' : 'off'}">
      <div class="skh"><img src="${skillIcon(id, d.color)}" alt=""><div><b>${esc(d.name)}</b><span>${esc(d.desc)}</span>${has ? `<small>${statLine(id, k)}</small>` : ''}</div>
        <div class="skr">${has ? `${pips(k.r, MAX_RANK)}<button class="up" data-rank="${id}" ${canRank(id) ? '' : 'disabled'} aria-label="Повысить ранг">+</button>` : canLearn(id) ? `<button data-learn="${id}">Изучить · 1 очко</button>` : `<span class="why">${learned < 5 && !s.freeLearn ? 'Откроется при выборе на новом уровне' : 'Нужно очко навыков'}</span>`}</div></div>
      ${has ? `<div class="bslots">На панель: ${s.bar.map((b, i) => `<button class="bslot ${b === id ? 'on' : ''}" data-slot="${id}:${i}">${i + 1}</button>`).join('')}</div>` : ''}
      <div class="exts">${exts}</div>
    </div>`;
  };
  const html = `
    <header><h2>Навыки · ${CLASSES[s.cls].name}</h2><span class="pts">Очки: <b>${s.points}</b></span><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <div class="skills2">${skillIds().map(card).join('')}</div>
    <footer><button class="ghost danger" id="respec" ${respecRefund() ? '' : 'disabled'}>${respecArm ? `Точно сбросить? Вернётся ${respecRefund()} очк.` : `Сбросить все навыки (${respecRefund()} очк.)`}</button><button data-close>Готово</button></footer>`;
  const keep = modal === 'skills' ? document.querySelector('#modal .skills2')?.scrollTop || 0 : 0;
  const m = open('skills', html, 'wide skillsm');
  $('.skills2', m).scrollTop = keep;
  const re = () => { save(); openSkills(); };
  m.querySelectorAll('[data-learn]').forEach((b) => (b.onclick = () => { const id = b.dataset.learn, k = s.skills[id]; if (!canLearn(id)) return; k.r = 1; k.bought = true; s.points--; const i = s.bar.indexOf(null); if (i >= 0) s.bar[i] = id; re(); }));
  m.querySelectorAll('[data-rank]').forEach((b) => (b.onclick = () => { const id = b.dataset.rank; if (canRank(id)) { s.skills[id].r++; s.points--; re(); } }));
  m.querySelectorAll('[data-ext]').forEach((b) => (b.onclick = () => { const [id, i] = b.dataset.ext.split(':'); if (canExt(id, +i)) { s.skills[id].e[+i]++; s.points--; re(); } }));
  m.querySelectorAll('[data-perk]').forEach((b) => (b.onclick = () => {
    const [id, i, j] = b.dataset.perk.split(':'), k = s.skills[id]; k.p ||= [null, null, null];
    const cur = k.p[+i];
    if (cur === +j) return;
    if (cur === 0 || cur === 1) { k.p[+i] = +j; } // смена без траты и без сброса
    else if (canPerk(id, +i)) { k.p[+i] = +j; s.points--; }
    else return;
    toast(`Перк: ${perksFor(sdef(id).exts[+i])[+j].n}`); re();
  }));
  m.querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => { const [id, i] = b.dataset.slot.split(':'); const j = s.bar.indexOf(id); if (j >= 0) s.bar[j] = s.bar[+i]; s.bar[+i] = id; re(); }));
  $('#respec', m).onclick = () => {
    if (!respecArm) { respecArm = true; openSkills(); setTimeout(() => { if (respecArm) { respecArm = false; if (modal === 'skills') openSkills(); } }, 4000); return; }
    respecArm = false; respec(); bus.emit('respec'); save(); toast('Навыки сброшены. Вложите очки, чтобы изучить их заново.'); openSkills();
  };
}
const pips = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
function uniqueFor(id) {
  for (const sl of SLOTS) { const it = H.s.equip[sl]; const u = it?.uid && UNIQUE_BY_ID[it.uid]; if (u && it.dur > 0 && u.eff && JSON.stringify(u.mod.toString()).includes(`'${id}'`)) return `${u.name}: ${u.eff}`; }
  return '';
}

// ---------- предметы ----------
function affixLines(it) {
  const out = Object.entries(it.imp || {}).map(([k, v]) => `<p class="imp">${AFFIX[k].t(v)} <i>(${STYLE_NAMES[it.style]})</i></p>`);
  out.push(...Object.entries(it.aff || {}).map(([k, v]) => `<p class="aff">${AFFIX[k].t(v)}</p>`));
  const E = it.epoch && EPOCH_BY_ID[it.epoch];
  if (E) out.push(`<p class="eeff">✦ ${esc(E.eff)}</p>`);
  const u = it.uid && UNIQUE_BY_ID[it.uid];
  if (u?.biome) out.push(`<p class="ueff">⌂ Вещь края «${esc(landName(u.biome))}»</p>`);
  if (u) out.push(`<p class="ueff">★ ${esc(u.eff)}${u.cls && u.cls !== H.s.cls ? ` <i>(для класса ${CLASSES[u.cls].name})</i>` : ''}</p>`);
  return out.join('');
}
const LAND_NAMES = { forest: 'Ржавый лес', swamp: 'Гнилые топи', mountains: 'Сколотые горы', ash: 'Пепельные пустоши', edge: 'Чёрный Предел', oasis: 'Пальмовые сады', canyon: 'Красные каньоны', buried: 'Погребённый город', glass: 'Стеклянная пустыня', sunnecro: 'Некрополь Солнца' };
const landName = (id) => LAND_NAMES[id] || id;
function itemCard(it, actions = '') {
  const R = RARITY[it.rarity], broken = it.dur <= 0;
  return `<div class="card r${it.rarity}">
    <div class="ct"><img src="${itemIcon(it)}" alt=""><div><b style="color:${R.color}">${esc(it.name)}</b><span>${R.name} · ${it.style ? STYLE_NAMES[it.style] : slotName(it.slot, CLASSES[H.s.cls])} · ур. ${it.ilvl}${it.df ? ` · <i class="idf">${esc(diffName(it.df))}</i>` : ''}</span></div></div>
    <p>${it.slot === 'weapon' ? `Урон: <b>${num(it.min)}–${num(it.max)}</b>` : `Броня: <b>${num(it.armor)}</b>`}</p>
    ${affixLines(it)}
    <p class="${broken ? 'bad' : 'dim'}">Прочность: ${it.dur} / ${it.maxDur}${broken ? ' — сломан, не действует' : ''}</p>
    ${!canEquip(it) ? `<p class="bad">${cantWhy(it)}</p>` : cmp(it)}
    <div class="acts">${actions}</div></div>`;
}
// сравнение с надетым: считаем героя целиком, с бонусами и той, и другой вещи
function cmp(it) {
  const s = H.s, cur = s.equip[it.slot];
  if (cur === it) return '';
  const a = stats(), b = stats({ ...s, equip: { ...s.equip, [it.slot]: it } });
  const line = (name, k) => {
    if (!Number.isFinite(k) || Math.abs(k - 1) < 0.005) return '';
    const up = k > 1, r = up ? k : 1 / k;
    const v = r >= 3 ? `в ${r >= 10 ? num(Math.round(r)) : r.toFixed(1).replace('.', ',')} раз${r >= 10 ? '' : 'а'}` : `${up ? '+' : '−'}${Math.round(Math.abs(k - 1) * 100)}%`;
    return `<p class="cmp ${up ? 'good' : 'bad'}">${up ? '▲' : '▼'} ${name}: ${r >= 3 ? (up ? 'больше ' : 'меньше ') : ''}${v}</p>`;
  };
  const out = line('Урон', offence(b) / offence(a)) + line('Живучесть', defence(b) / defence(a));
  return out || '<p class="cmp">По силе как надетый предмет</p>';
}
const cell = (it, attrs) => it
  ? `<button class="cell r${it.rarity} ${it.dur <= 0 ? 'broken' : ''}" ${attrs}><img src="${itemIcon(it)}" alt="${esc(it.name)}"></button>`
  : `<div class="cell empty"></div>`;

let invPortrait = null, lastTap = null;
// фильтр «подбирать»: в сохранении героя и запасной копией в браузере
const pickOn = (r) => {
  return pickAllowed(r);
};
export function openInventory() {
  const s = H.s, st = stats();
  const droppable = s.bag.filter((it) => !pickOn(it.rarity)); // снятые фильтры: выбросить и не подбирать
  const hasShield = CLASSES[s.cls].shield;
  const slot = (sl) => `<div class="eq e-${sl}"><label>${slotName(sl, CLASSES[H.s.cls])}</label>${s.equip[sl] ? cell(s.equip[sl], `data-eq="${sl}"`) : '<div class="cell empty"></div>'}</div>`;
  const html = `
    <header><h2>Снаряжение</h2><span class="pts">${s.gold} зол.</span><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <div class="inv3">
      <div class="doll2">
        ${slot('helm')}${slot('weapon')}${slot('chest')}${slot('gloves')}${hasShield ? slot('shield') : '<div class="eq e-shield"></div>'}${CLASSES[s.cls].noBoots ? '<div class="eq e-boots"></div>' : slot('boots')}
        <div class="fig">${invPortrait ? `<img src="${invPortrait}" alt="Герой">` : ''}</div>
        <div class="st2">
          <span>❤ <b>${st.maxHp}</b></span><span>✦ <b>${st.maxMana}</b></span><span>⚔ <b>${num(st.min)}–${num(st.max)}</b></span><span>⛨ <b>${num(st.armor)}</b></span><span>Сопр. <b>${Math.round(st.res * 100)}%</b></span><span>Крит <b>${Math.round(st.crit * 100)}%</b></span>${st.dmgMul > 1 ? `<span>Урон <b>+${Math.round((st.dmgMul - 1) * 100)}%</b></span>` : ''}${st.cdr ? `<span>Перезар. <b>−${Math.round(st.cdr * 100)}%</b></span>` : ''}
          <span class="pages">${CAMP === 3 ? 'Журнал' : CAMP === 2 ? 'Таблички' : 'Записки'}: ${s.pages.length}/${SECRETS.length}${s.pages.length ? ' · <button class="link" id="readp">читать</button>' : ''}</span>
        </div>
      </div>
      <div class="bagbox"><div class="bagh">Сумка <small>${s.bag.length}/${BAG_SIZE} · двойное нажатие — надеть или снять</small></div>
<div class="bag">${Array.from({ length: BAG_SIZE }, (_, i) => cell(s.bag[i], `data-bag="${i}"`)).join('')}</div>
        <div class="sellbar bagflt">${RARITY.map((R) => `<label class="chip" style="--c:${R.color}" title="Отмечено — вещи этой редкости подбираются и не выбрасываются"><input type="checkbox" data-pick="${R.id}" ${pickOn(R.id) ? 'checked' : ''}>${R.name}</label>`).join('')}
          <button id="dropall" class="ghost danger" ${droppable.length ? '' : 'disabled'}>${dropArm ? `Точно выбросить ${droppable.length} шт.?` : `Выбросить всё · ${droppable.length} шт.`}</button></div></div>
      <div id="detail">${selected ? detailHtml() : '<p class="hint">Нажмите на предмет, чтобы увидеть свойства. Двойное нажатие надевает вещь из сумки или снимает надетую.</p>'}</div>
    </div>`;
  const prevScroll = modal === 'inv' ? $('#modal .bagbox')?.scrollTop || 0 : 0;
  const m = open('inv', html, 'wide dock invm');
  $('.bagbox', m).scrollTop = prevScroll;
  G.scene?.heroPortrait((src) => { if (!src) return; invPortrait = src; const f = $('#modal .fig'); if (f && modal === 'inv') f.innerHTML = `<img src="${src}" alt="Герой">`; });
  const cam = G.scene?.cameras.main;
  if (cam && innerWidth >= 1000 && innerWidth / innerHeight >= 4 / 3) cam.setFollowOffset(-G.scene.scale.width * 0.27, 0);
  const pickCell = (b, sel) => {
    const now = performance.now();
    // двойное нажатие: из сумки — надеть, надетое — снять
    if (lastTap && lastTap.it === sel.it && now - lastTap.t < 380) {
      lastTap = null; selected = null;
      if (sel.where === 'bag') { if (canEquip(sel.it)) { equip(sel.it); sfx.item?.(1); } else toast(cantWhy(sel.it)); }
      else unequip(sel.it.slot);
      return openInventory();
    }
    lastTap = { it: sel.it, t: now };
    selected = sel;
    m.querySelectorAll('.cell.sel').forEach((c) => c.classList.remove('sel'));
    b.classList.add('sel');
    const d = $('#detail', m); d.innerHTML = detailHtml(); d.scrollTop = 0;
    wireDetail(m, openInventory);
  };
  m.querySelectorAll('[data-bag]').forEach((b) => (b.onclick = () => pickCell(b, { it: s.bag[+b.dataset.bag], where: 'bag' })));
  m.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => pickCell(b, { it: s.equip[b.dataset.eq], where: 'eq' })));
  if (selected) m.querySelectorAll('[data-bag],[data-eq]').forEach((b) => { const it = b.dataset.bag ? s.bag[+b.dataset.bag] : s.equip[b.dataset.eq]; if (it === selected.it) b.classList.add('sel'); });
  m.querySelectorAll('[data-pick]').forEach((b) => (b.onchange = () => { (s.pick ||= {})[b.dataset.pick] = b.checked; try { localStorage.setItem('asheron-pick', JSON.stringify(s.pick)); } catch (e) { /* нет */ } dropArm = false; save(); openInventory(); }));
  const da = $('#dropall', m);
  if (da) da.onclick = () => {
    if (!dropArm) { dropArm = true; openInventory(); setTimeout(() => { if (dropArm) { dropArm = false; if (modal === 'inv') openInventory(); } }, 4000); return; }
    dropArm = false; const n = droppable.length; s.bag = s.bag.filter((it) => !droppable.includes(it)); selected = null; save(); bus.emit('bag'); toast(`Выброшено вещей: ${n}`); openInventory();
  };
  const rp = $('#readp', m); if (rp) rp.onclick = () => openDialog({ name: CAMP === 3 ? 'Вахтенный журнал маяка' : CAMP === 2 ? 'Таблички звездочёта' : 'Записки стража', lines: s.pages.map((id) => SECRETS.find((x) => x.id === id).page), page: true });
  wireDetail(m, openInventory);
}
function detailHtml() {
  const { it, where } = selected;
  if (where === 'eq') return itemCard(it, `<button data-act="unequip">Снять</button>`);
  return itemCard(it, `${canEquip(it) ? '<button data-act="equip">Надеть</button>' : ''}<button class="ghost" data-act="drop">Выбросить</button>`);
}
function wireDetail(m, reopen) {
  m.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
    const { it } = selected, s = H.s, act = b.dataset.act;
    if (act === 'equip') { equip(it); selected = null; }
    if (act === 'unequip') { unequip(it.slot); selected = null; }
    if (act === 'drop') { s.bag.splice(s.bag.indexOf(it), 1); selected = null; }
    reopen();
  }));
}

// ---------- торговец: вкладки «Купить» и «Продать» ----------
export function openShop() {
  const s = H.s;
  if (!s.shop?.length) refreshShop(s.shopAt);
  const vi = Math.max(0, s.shopAt);
  const name = ['Торговец Бран', 'Купчиха Рута', 'Меняла Дорн', 'Караванщик Сайф', 'Скупщик Мор'][vi];
  const pot = (k, label) => `<button class="potbuy" data-pot="${k}" ${s.gold >= 20 && s.potions[k] < 10 ? '' : 'disabled'}><span class="pd ${k}"></span>${label} <small>${s.potions[k]}/10</small><b>20 зол.</b></button>`;
  const sellable = s.bag.filter((it) => !sellKeep[it.rarity]);
  const sellSum = sellable.reduce((a, it) => a + sellPrice(it), 0);
  const body = shopTab === 'buy' ? `
      <div class="shoplist">${s.shop.map((it, i) => `
        <button class="srow r${it.rarity} ${selected?.it === it ? 'on' : ''}" data-shop="${i}"><img src="${itemIcon(it)}" alt=""><span><b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><small>${slotName(it.slot, CLASSES[H.s.cls])} · ${it.slot === 'weapon' ? `урон ${num(it.min)}–${num(it.max)}` : `броня ${num(it.armor)}`}${Object.keys(it.aff || {}).length ? ' · ★' : ''}</small></span><em class="${s.gold >= it.price ? '' : 'bad'}">${it.price} зол.</em></button>`).join('') || '<p class="hint">Всё распродано. Загляните после следующего похода.</p>'}</div>
      <div class="pots">${pot('hp', 'Зелье лечения')}${pot('mana', 'Зелье маны')}</div>`
    : `
      <div class="sellbar">
        <span>Не продавать «всё»:</span>
        ${RARITY.map((R) => `<label class="chip" style="--c:${R.color}"><input type="checkbox" data-keep="${R.id}" ${sellKeep[R.id] ? 'checked' : ''}>${R.name}</label>`).join('')}
        <button id="sellall" ${sellable.length ? '' : 'disabled'}>Продать всё · ${sellable.length} шт. · ${sellSum} зол.</button>
      </div>
      <div class="shoplist">${s.bag.map((it, i) => `
        <div class="srow r${it.rarity} ${selected?.it === it ? 'on' : ''}"><button class="sinfo" data-bag="${i}"><img src="${itemIcon(it)}" alt=""><span><b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><small>${slotName(it.slot, CLASSES[H.s.cls])} · ${it.slot === 'weapon' ? `урон ${num(it.min)}–${num(it.max)}` : `броня ${num(it.armor)}`}${it.dur <= 0 ? ' · сломан' : ''}</small></span></button><button class="sell" data-sell="${i}">Продать · ${sellPrice(it)}</button></div>`).join('') || '<p class="hint">Сумка пуста.</p>'}</div>`;
  const html = `
    <header><h2>${esc(name)}</h2><span class="pts">${s.gold} зол.</span><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <div class="tabs"><button class="${shopTab === 'buy' ? 'on' : ''}" data-tab="buy">Купить</button><button class="${shopTab === 'sell' ? 'on' : ''}" data-tab="sell">Продать <small>${s.bag.length}</small></button></div>
    <div class="shopgrid"><div>${body}</div><div id="detail">${selected ? shopDetail() : '<p class="hint">Нажмите на вещь, чтобы сравнить её с надетой.</p>'}</div></div>`;
  const m = open('shop', html, 'wide');
  m.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { shopTab = b.dataset.tab; selected = null; openShop(); }));
  m.querySelectorAll('[data-shop]').forEach((b) => (b.onclick = () => { selected = { it: s.shop[+b.dataset.shop], where: 'shop' }; openShop(); }));
  m.querySelectorAll('[data-bag]').forEach((b) => (b.onclick = () => { selected = { it: s.bag[+b.dataset.bag], where: 'bag' }; openShop(); }));
  m.querySelectorAll('[data-sell]').forEach((b) => (b.onclick = () => { const it = s.bag[+b.dataset.sell]; sell(it); openShop(); }));
  m.querySelectorAll('[data-pot]').forEach((b) => (b.onclick = () => { s.gold -= 20; s.potions[b.dataset.pot]++; openShop(); }));
  m.querySelectorAll('[data-keep]').forEach((b) => (b.onchange = () => { sellKeep[b.dataset.keep] = b.checked; openShop(); }));
  const sa = $('#sellall', m);
  if (sa) sa.onclick = () => { const n = sellable.length; sellable.forEach(sell); toast(`Продано ${n} вещей за ${sellSum} зол.`); selected = null; openShop(); };
  m.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
    const { it } = selected, act = b.dataset.act;
    if (act === 'buy') { if (s.bag.length >= BAG_SIZE) return toast('Сумка полна.'); s.gold -= it.price; s.shop.splice(s.shop.indexOf(it), 1); delete it.price; s.bag.push(it); selected = { it, where: 'bag' }; }
    if (act === 'sell') { sell(it); selected = null; }
    if (act === 'equip') { equip(it); selected = null; }
    openShop();
  }));
}
function sell(it) { const s = H.s; const i = s.bag.indexOf(it); if (i < 0) return; s.bag.splice(i, 1); s.gold += sellPrice(it); }
function shopDetail() {
  const { it, where } = selected;
  if (where === 'shop') return itemCard(it, `<button data-act="buy" ${H.s.gold >= it.price ? '' : 'disabled'}>Купить за ${it.price} зол.</button>`);
  return itemCard(it, `${canEquip(it) ? '<button data-act="equip">Надеть</button>' : ''}<button data-act="sell">Продать за ${sellPrice(it)} зол.</button>`);
}

// ---------- кузнец ----------
export function openSmith() {
  const s = H.s;
  const items = [...SLOTS.map((sl) => s.equip[sl]).filter(Boolean), ...s.bag].filter((it) => it.dur < it.maxDur);
  const total = items.reduce((a, it) => a + repairCost(it), 0);
  const vi = biomeIdx();
  const html = `
    <header><h2>${['Кузнец Тордвин', 'Кузнец Яков', 'Кузнец Брок', 'Кузнец Огнеслав', 'Кузнец Безымянный'][vi]}</h2><span class="pts">${s.gold} зол.</span><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <p class="sub">Сломал — неси. Потерял — не неси.</p>
    ${items.length ? `<div class="rep">${items.map((it, i) => `
      <div class="reprow r${it.rarity}"><img src="${itemIcon(it)}" alt=""><div><b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><span class="durbar"><i style="width:${(it.dur / it.maxDur) * 100}%"></i></span><small>${it.dur} / ${it.maxDur}</small></div>
      <button data-rep="${i}" ${s.gold >= repairCost(it) ? '' : 'disabled'}>Починить · ${repairCost(it)}</button></div>`).join('')}</div>
      <footer><span></span><button id="repall" ${s.gold >= total ? '' : 'disabled'}>Починить всё · ${total} зол.</button></footer>`
    : '<p class="hint">Всё снаряжение целое. Кузнец разочарованно откладывает молот.</p>'}`;
  const m = open('smith', html);
  m.querySelectorAll('[data-rep]').forEach((b) => (b.onclick = () => { const it = items[+b.dataset.rep]; s.gold -= repairCost(it); it.dur = it.maxDur; bus.emit('gear'); openSmith(); }));
  const all = $('#repall', m);
  if (all) all.onclick = () => { items.forEach((it) => { s.gold -= repairCost(it); it.dur = it.maxDur; }); bus.emit('gear'); openSmith(); };
}
const biomeIdx = () => Math.max(0, Math.min(4, Math.floor((G.scene?.hero.x || 0) / 9000)));

// ---------- путевые камни ----------
function openWaypoint() {
  const s = H.s, here = biomeIdx();
  const mates = G.scene?.groupTargets?.() || [];
  const m = open('wp', `
    <header><h2>Путевой камень</h2><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <p class="sub">Руны вспыхивают под ладонью. Камень помнит деревни, где вы уже были.</p>
    <button class="wp group" id="wp-group" ${mates.length ? '' : 'disabled'}><b>Найти группу...</b><small>${mates.length ? `Перенестись к игроку: ${esc(mates[0].n)} (${esc(mates[0].where)})${mates.length > 1 ? ` и ещё ${mates.length - 1}` : ''}` : 'Сейчас в этой кампании никто не играет'}</small></button>
    <div class="wps arena-row"><button class="wp arena" id="wp-arena"><b>Арена</b><small>${NET.mode === 'ws' ? 'Бой с игроком; если никого нет — с ботом' : 'Бой с ботом своего уровня'} · ★ ${s.stars || 0}/5</small></button><button class="wp" id="wp-top"><b>Лидеры арены</b><small>PVP и BOTS</small></button></div>
    <div class="wps">${BIOMES.map((B, i) => `<button class="wp ${i === here ? 'cur' : ''}" data-wp="${i}" ${s.visited.includes(i) ? '' : 'disabled'}><b>${B.village}</b><small>${s.visited.includes(i) ? (i === here ? 'Вы здесь' : `Край: ${B.name}`) : 'Ещё не открыта'}</small></button>`).join('')}</div>`);
  m.querySelectorAll('[data-wp]').forEach((b) => (b.onclick = () => { forceClose(); if (+b.dataset.wp !== here) G.scene.travel(+b.dataset.wp); }));
  m.querySelector('#wp-arena').onclick = () => { forceClose(); G.scene.arena.find(); };
  m.querySelector('#wp-top').onclick = () => openArenaTop('pvp');
  const gb = m.querySelector('#wp-group');
  if (gb && mates.length) gb.onclick = () => { forceClose(); G.scene.joinGroup(mates[0]); };
}

// ---------- таблица лидеров арены: место — по уровню побеждённого соперника ----------
let topTab = 'pvp', topData = null;
function openArenaTop(tab, data) {
  if (tab) topTab = tab;
  if (data) topData = data;
  if (!data && arenaSend({ t: 'ar_top' })) topData = topData || null;
  const lb = localBoard();
  const rows = (topData ? topData[topTab] : Object.values(lb[topTab] || {}).sort((a, b) => b.best - a.best || b.wins - a.wins)) || [];
  const m = open('arenatop', `
    <header><h2>Лидеры арены</h2></header>
    <div class="tabs"><button class="tab ${topTab === 'pvp' ? 'on' : ''}" data-tab="pvp">PVP</button><button class="tab ${topTab === 'bots' ? 'on' : ''}" data-tab="bots">BOTS</button></div>
    <p class="sub">${topData ? 'Место — по уровню самого сильного побеждённого соперника.' : NET.mode === 'ws' ? 'Загрузка…' : 'Сервер недоступен — показаны победы на этом устройстве.'}</p>
    <table class="lead"><tr><th>#</th><th>Герой</th><th>Класс</th><th>Лучший соперник</th><th>Побед</th></tr>
    ${rows.length ? rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.n || 'Странник')}</td><td>${esc(CLASSES[r.c]?.name || '')}</td><td>ур. ${r.best | 0}</td><td>${r.wins | 0}</td></tr>`).join('') : '<tr><td colspan="5" class="hint">Пока никто не побеждал</td></tr>'}</table>`);
  m.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => openArenaTop(b.dataset.tab, topData)));
}

// ---------- статуя Судии: сложность ----------
function openStatue() {
  const s = H.s, cur = s.diff || 0;
  // Кошмар открыт всем героям сразу; дальше — после прохождения предыдущей сложности
  const top = Math.max(s.maxDiff || 0, cur, 1);
  const m = open('wp', `
    <header><h2>Статуя Судии</h2><button data-close class="x" aria-label="Закрыть">✕</button></header>
    <p class="sub">Каменный судия держит весы. Положите ладонь на чашу — и мир станет таким, каким вы его выдержите.</p>
    <div class="diffs">${DIFFS.map((n, i) => {
      const open = i <= top, p = s.dprog?.[i];
      const info = i === cur ? 'Сейчас' : !open ? 'Откроется, когда пройдёте путь на прошлой сложности' : p ? `Боссов повержено: ${p.bosses.length}/5` : 'Путь с начала';
      const ico = ART()[`ico_diff_${i}`];
      return `<button class="dif ${i === cur ? 'cur' : ''}" data-d="${i}" ${open ? '' : 'disabled'}>${ico ? `<img src="${ico}" alt="">` : '<span class="dph"></span>'}<span class="dt"><b>${esc(n)}</b><small>${info}</small></span></button>`;
    }).join('')}</div>
    <p class="hint">Уровень, вещи и навыки остаются. Прогресс каждой сложности хранится отдельно. Сложность общая для всех кампаний героя.</p>`);
  m.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { forceClose(); if (+b.dataset.d !== cur) G.scene.newCycle(+b.dataset.d); }));
}

// ---------- диалог / записки ----------
function openDialog({ name, lines, page, then }) {
  let i = 0;
  const draw = () => {
    const m = open('dialog', `
      <header><h2>${esc(name)}</h2><button data-close class="x" aria-label="Закрыть">✕</button></header>
      <div class="line ${page && /Записки|страница|Табличка/.test(lines[i]) ? 'parch' : ''}">${esc(lines[i]).split('\n').map((t) => `<p>${t}</p>`).join('')}</div>
      <footer><span class="page">${i + 1} / ${lines.length}</span><button id="next">${i < lines.length - 1 ? 'Далее' : 'Закрыть'}</button></footer>`, 'dialog');
    $('#next', m).onclick = () => { if (i < lines.length - 1) { i++; draw(); } else { close(); then?.(); } };
  };
  draw();
}

// ---------- открыт новый класс ----------
function showUnlock(id, then) {
  const L = LOCKED[id];
  const m = open('victory', `
    <h2>Новый герой открыт!</h2>
    <div class="victory unlock">
      <img src="img/cls_${id}.jpg" alt="${esc(L.name)}">
      <h3>${esc(L.name)}</h3>
      <p class="sub">${esc(L.desc)}</p>
      <p>Награда за прохождение кампании «${esc(L.campName)}». Теперь его можно выбрать при создании нового героя (в этом браузере).</p>
      <p class="hint">Навыки: ${L.skills.map(esc).join(' · ')}</p>
    </div>
    <footer><button id="unl-ok">Дальше</button></footer>`, 'center');
  $('#unl-ok', m).onclick = () => { forceClose(); then?.(); };
}

// ---------- путь пройден: выбор сложности ----------
function showVictory() {
  const d = H.s.diff || 0;
  H.s.maxDiff = Math.max(H.s.maxDiff || 0, Math.min(MAX_DIFF, d + 1));
  const last = d >= MAX_DIFF;
  const m = open('victory', `
    <h2>Путь пройден</h2>
    <div class="victory">
      <p class="sub">${CAMP > 1 ? esc(VICTORY_TEXT) : 'Страж пал, и дорога Ашерона замкнулась кольцом.'} Вас вернёт в ${esc(BIOMES[0].village)}, где путь начнётся снова.</p>
      <p>Сейчас сложность: <b>${esc(diffName(d))}</b>. На «${esc(diffName(d + 1))}» монстры в ${esc(BIOMES[0].name)} вчетверо крепче, чем были в ${esc(BIOMES[4].name)}, и каждый новый край — ещё вдвое. Добыча богаче.</p>
      <p class="hint">Уровень, навыки, вещи и золото остаются с вами. Боссы, деревни и сундуки на путях открываются заново.</p>
    </div>
    <footer><button class="ghost" id="stay">Пройти снова: «${esc(diffName(d))}»</button>${last ? '' : `<button id="harder">Сложность «${esc(diffName(d + 1))}»</button>`}</footer>`, 'center');
  $('#stay', m).onclick = () => { forceClose(); G.scene.newCycle(false); };
  if (!last) $('#harder', m).onclick = () => { forceClose(); G.scene.newCycle(true); };
}

// ---------- чат: общий и земли ----------
let chatCh = 'g';
function initChat() {
  const box = $('#chat'), log = $('.log', box), form = $('.row', box), inp = $('input', form), chan = $('.chan', form);
  const landName = () => BIOMES[G.scene ? G.scene.cur : 0]?.name || '';
  const setChan = () => { chan.textContent = chatCh === 'g' ? 'Все' : 'Земля'; chan.classList.toggle('l', chatCh === 'l'); chan.title = chatCh === 'g' ? 'Общий чат' : `Чат земли: ${landName()}`; };
  chan.onclick = () => { chatCh = chatCh === 'g' ? 'l' : 'g'; setChan(); inp.focus(); };
  const kb = (on) => { const k = G.scene?.input.keyboard; if (!k) return; k.enabled = on; if (on) k.enableGlobalCapture(); else { k.disableGlobalCapture(); k.resetKeys(); } };
  inp.onfocus = () => { kb(false); box.classList.add('open'); };
  inp.onblur = () => { kb(true); setTimeout(() => { if (document.activeElement !== inp) { box.classList.remove('open'); form.hidden = true; } }, 150); };
  inp.onkeydown = (e) => { if (e.key === 'Escape') { inp.value = ''; inp.blur(); } e.stopPropagation(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    const t = inp.value.trim();
    if (t) sendChat(t, chatCh, G.scene ? G.scene.cur : 0, H.s?.name || player.name || 'Странник');
    inp.value = ''; inp.blur();
  };
  bus.on('chat', (m) => {
    const myLand = G.scene ? G.scene.cur : 0;
    if (m.ch === 'l' && m.land !== myLand && !m.mine) return;
    const p = document.createElement('p');
    p.className = `${m.ch === 'l' ? 'l' : ''} ${m.mine ? 'mine' : ''}`;
    if (m.ch === 'l') { const i = document.createElement('i'); i.textContent = `[${BIOMES[m.land]?.name || 'земля'}]`; p.append(i); }
    const b = document.createElement('b'); b.textContent = `${m.name}: `; p.append(b, document.createTextNode(m.text));
    log.append(p);
    while (log.children.length > 60) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    setTimeout(() => p.classList.add('old'), 20000);
  });
  bus.on('net', () => {
    const o = $('#online');
    o.hidden = NET.mode === 'off';
    o.textContent = `В сети: ${NET.online}`;
  });
  setChan();
}
function openChat() {
  const box = $('#chat'), form = $('.row', box);
  form.hidden = false;
  $('input', form).focus();
}

function showDeath() {
  const m = open('death', `<h2 class="dead">Вы пали</h2><p class="sub">Жители ближайшей деревни нашли вас на дороге и выходили. Пока вас несли, из кошеля пропала десятая часть золота.</p><footer><span></span><button id="rise">Очнуться в деревне</button></footer>`, 'center');
  $('#rise', m).onclick = () => { forceClose(); G.scene.respawn(); };
}
