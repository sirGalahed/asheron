// Накапливаемые классовые бафы и базовое сопротивление урону.
// Стаки растут от действий героя и спадают, если он долго не в бою.
export const CLASS_BUFF = {
  barbarian:   { n: 'Свирепость', d: 'Каждый удар по врагу: +3% к урону и +1% к скорости за заряд.', col: '#e0402a', glyph: 'fury', max: 12, on: { hit: 0.35, kill: 1 }, per: { dmg: 0.03, speed: 0.01 }, res: 10 },
  amazon:      { n: 'Сосредоточенность', d: 'Критические удары и убийства: +2% к шансу крита и +2% к урону за заряд.', col: '#7ad04a', glyph: 'focus', max: 10, on: { crit: 1, kill: 0.6 }, per: { crit: 0.02, dmg: 0.02 }, res: 4 },
  sorceress:   { n: 'Поток маны', d: 'Каждое заклинание: +3% к урону и +0.6 к восстановлению маны за заряд.', col: '#5aa8ff', glyph: 'flow', max: 10, on: { cast: 1 }, per: { dmg: 0.03, mreg: 0.6 }, res: 0 },
  paladin:     { n: 'Непоколебимость', d: 'Каждый полученный удар: +3% к сопротивлению урону и +1 к восстановлению здоровья за заряд.', col: '#ffd86a', glyph: 'stand', max: 10, on: { hurt: 1, cast: 0.25 }, per: { res: 0.03, hreg: 1 }, res: 12 },
  oracle:      { n: 'Предначертание', d: 'Каждый враг, обращённый в пыль отсчётом: +2% к урону и +2% к сопротивлению урону за заряд.', col: '#c8a0ff', glyph: 'focus', max: 10, on: { doom: 1, kill: 0.2 }, per: { dmg: 0.02, res: 0.02 }, res: 4 },
  dervish:     { n: 'Ритм', d: 'Каждый удар подряд: +3% к урону и +2% к скорости за заряд. Остановишься — ритм гаснет.', col: '#f4e2a8', glyph: 'fury', max: 12, on: { hit: 0.5, kill: 1 }, per: { dmg: 0.03, speed: 0.02 }, res: 8 },
  tidecaller:  { n: 'Прилив', d: 'Каждое заклинание поднимает прилив: +3% к урону и +3 к восстановлению здоровья за заряд.', col: '#7ad0ff', glyph: 'flow', max: 10, on: { cast: 1, kill: 0.5 }, per: { dmg: 0.03, hreg: 3 }, res: 4 },
  necromancer: { n: 'Тёмная жатва', d: 'Каждое убийство: +3% к урону и 0.5% вампиризма за заряд.', col: '#b06aff', glyph: 'reap', max: 12, on: { kill: 1 }, per: { dmg: 0.03, leech: 0.005 }, res: 6 },
};
export const RES_CAP = 0.6;
const HOLD = 4, DECAY = 0.9; // секунд до спада и секунд на один заряд

export class Stacks {
  constructor(cls) { this.def = CLASS_BUFF[cls]; this.v = 0; this.idle = 0; }
  add(ev) {
    const g = this.def.on[ev]; if (!g) return;
    this.v = Math.min(this.def.max, this.v + g); this.idle = 0;
  }
  tick(dt) {
    this.idle += dt;
    if (this.idle > HOLD && this.v > 0) this.v = Math.max(0, this.v - dt / DECAY);
  }
  get n() { return Math.floor(this.v); }
  mod(k) { return (this.def.per[k] || 0) * this.n; }
}
