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
test('경량화지수는 소수점 셋째 자리에서 버린다 (별표 2 제7장, 공단 화면의 decimalFormat2)', () => {
  assert.ok(R.lightIndex('normal', 26.72, 500) > 1.006);
  assert.strictEqual(R.officialIndex('normal', 26.72, 500), 1);
  assert.strictEqual(R.officialIndex('normal', 26.81, 500), 1.01);
  assert.strictEqual(R.officialIndex('normal', 30, 500), 1.13);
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

test('개선 안내는 지금 상태에 맞는 말로 나온다', () => {
  const says = (t, a) => R.improve(t, a).flatMap(s => s.plans.flatMap(p => p.changes.map(c => c.to)));
  assert.ok(says('foam', { body: 'white', att: 'noSign' }).includes('라벨·부속을 떼어서 버리라는 안내 문구 넣기'));
  assert.ok(!says('foam', { body: 'white', att: 'noSign' }).some(x => x.includes('인쇄를 필수')));
  assert.ok(says('psp', { body: 'white', att: 'print' }).includes('몸체 인쇄를 필수 표시사항만으로 줄이기'));
  // 색이나 PVC가 문제인데 다른 재질을 분리하라거나 알루미늄을 줄이라고 하면 안 된다.
  assert.ok(!says('psp', { body: 'color', att: 'none' }).some(x => x.includes('다른 재질')));
  assert.ok(!says('foam', { body: 'color', att: 'none' }).some(x => x.includes('다른 재질')));
  assert.ok(!says('tray', { body: 'petColor', label: 'none', lid: 'none' }).some(x => /다른 재질|겹친/.test(x)));
  assert.ok(!says('film', { body: 'pvc', att: 'none' }).some(x => /알루미늄|겹친/.test(x)));
  for (const type of Object.keys(R.TYPES)) for (const f of R.TYPES[type].fields) for (const x of f.options) for (const k of x.only || []) assert.ok(f.options.some(y => y.v === k));
  for (const type of Object.keys(R.TYPES)) for (const f of R.TYPES[type].fields) for (const x of f.options)
    for (const k of Object.keys(x.from || {})) if (!(f.id === 'lid' && k === 'print')) assert.ok(f.options.some(y => y.v === k), f.id + k);
});

test('더 적게 바꿔 더 높은 등급이 되면 낮은 등급의 방법은 숨긴다', () => {
  assert.deepStrictEqual(R.improve('pet', { ...BASE.pet, body: 'petg' }).map(s => s.grade), [3]);
  assert.deepStrictEqual(R.improve('pet', { ...BASE.pet, color: 'etc' }).map(s => s.grade), [1, 3]);
  for (const type of Object.keys(R.TYPES)) { let i = 0; for (const a of all(type)) { if (i++ % 13) continue;
    const s = R.improve(type, a); for (let k = 1; k < s.length; k++) assert.ok(s[k].cost >= s[k - 1].cost); } }
});

test('사용 금지: 고시 제3조의 세 가지를 알린다', () => {
  const ids = (t, x) => R.banned(t, { ...BASE[t], ...x }).map(b => b.id + (b.sure ? '' : '?'));
  const L = { label: 'light', glue: 'fixed', tear: 'yes' };
  assert.deepStrictEqual(ids('pet', { use: 'drink' }), []);
  assert.deepStrictEqual(ids('pet', { use: 'drink', color: 'green' }), ['color']);
  assert.deepStrictEqual(ids('pet', { use: 'other', color: 'green' }), []);
  assert.deepStrictEqual(ids('pet', { use: 'drink', ...L }), ['glue']);
  assert.deepStrictEqual(ids('pet', { use: 'other', ...L }), []);
  assert.deepStrictEqual(ids('pet', { use: 'drink', ...L, label: 'none' }), []); // 숨은 답은 세지 않는다
  assert.deepStrictEqual(ids('pet', { cap: 'bad' }), ['pvc?']);
  for (const t of ['tray', 'film']) assert.deepStrictEqual(ids(t, { body: 'pvc' }), ['pvc']);
  for (const t of ['psp', 'foam']) assert.deepStrictEqual(ids(t, { att: 'pvc' }), ['pvc']);
});

test('금지된 포장은 늘 재활용 어려움이고, 개선안에는 금지된 것이 남지 않는다', () => {
  for (const type of Object.keys(R.TYPES)) { let i = 0; for (const a of all(type)) {
    if (R.banned(type, a).length) assert.strictEqual(R.evaluate(type, a).grade, 0, JSON.stringify(a));
    if (i++ % 13) continue;
    for (const s of R.improve(type, a)) for (const p of s.plans) assert.deepStrictEqual(R.banned(type, p.answers), []);
  } }
});

test('페트와 금속 결합 금지 예고는 금속이 있을 수 있는 마개에서만 알린다', () => {
  for (const cap of ['part', 'bad']) assert(R.metalNotice('pet', { ...BASE.pet, cap }));
  for (const cap of ['light', 'pet', 'sep', 'lid', 'heavy', 'law']) assert(!R.metalNotice('pet', { ...BASE.pet, cap }));
  for (const t of ['tray', 'film', 'psp', 'foam']) assert(!R.metalNotice(t, { ...BASE[t], cap: 'bad' }));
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
  const step = type === 'pet' || type === 'tray' ? 7 : 1;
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
