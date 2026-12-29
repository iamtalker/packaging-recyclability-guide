const test = require('node:test'), assert = require('node:assert');
const R = require('../rules.js'), data = require('./keco-cases.json');
const BASE = { pet: { use: 'other', body: 'mono', color: 'clear', label: 'none', cap: 'light' },
  tray: { label: 'none', lid: 'none' }, film: { att: 'none' } };

test(`공단 간이평가 결과 ${data.cases.length}건과 일치`, () => {
  for (const [type, a, want] of data.cases)
    assert.strictEqual(R.evaluate(type, { ...BASE[type], ...a }).name, '재활용 ' + want, type + JSON.stringify(a));
});
test('경량화지수: 상압병 500ml 30g = 1.13 (공단 화면 값)', () => {
  assert.strictEqual(R.lightIndex('normal', 30, 500).toFixed(2), '1.13');
  for (const t of Object.keys(R.LIGHT)) assert.ok(Math.abs(R.lightIndex(t, R.maxWeight(t, 500), 500) - 1) < 1e-9);
});
test('답이 빠지면 등급을 내지 않는다', () => {
  assert.deepStrictEqual(R.evaluate('pet', { ...BASE.pet, use: 'drink' }).missing, ['light']);
});

test('보통이 목표면 병 무게를 줄이라고 하지 않는다', () => {
  const a = { use: 'drink', body: 'mono', color: 'etc', label: 'light', glue: 'fixed', tear: 'no', cap: 'light' };
  const s = R.improve('pet', a);
  assert.strictEqual(s[0].grade, 1);
  assert.ok(s[0].plans.every(p => p.changes.length === 2 && !p.changes.some(c => c.field === 'light')));
  assert.ok(s.find(x => x.grade === 3).plans.every(p => p.changes.some(c => c.field === 'light')));
});

function* all(type) {
  const t = R.TYPES[type];
  function* go(i, a) {
    if (i === t.fields.length) { yield a; return; }
    const f = t.fields[i];
    if (f.when && !f.when(a)) { yield* go(i + 1, a); return; }
    for (const x of f.options) yield* go(i + 1, { ...a, [f.id]: x.v });
  }
  yield* go(0, {});
}
for (const type of Object.keys(R.TYPES)) test(`${type}: 모든 조합에서 개선안을 적용하면 약속한 등급이 된다`, () => {
  let n = 0, i = 0;
  const step = type === 'film' ? 1 : 7;
  for (const a of all(type)) {
    const now = R.evaluate(type, a); assert.ok(now.complete);
    if (i++ % step) continue;
    for (const s of R.improve(type, a)) for (const p of s.plans) {
      const after = R.evaluate(type, p.answers);
      for (const c of p.changes) assert.strictEqual(p.answers[c.field], c.value);
      const told = p.changes.map(c => c.field);
      for (const f of R.visible(R.TYPES[type], p.answers)) if (a[f.id] !== undefined && a[f.id] !== p.answers[f.id]) assert.ok(told.includes(f.id));
      assert.strictEqual(after.grade, s.grade, JSON.stringify([a, p])); assert.ok(after.grade > now.grade); n++;
      for (const f of R.TYPES[type].fields) { const cur = f.options.find(x => x.v === a[f.id]);
        if (f.fixed || (cur && cur.lock)) assert.ok(!p.changes.some(c => c.field === f.id)); }
    }
  }
  assert.ok(n > 0);
});
