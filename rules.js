/* 포장재 재활용 용이성 판정·개선 엔진
 * 근거: 포장재 재활용 용이성 등급평가 기준 별표 1 (환경부고시 제2025-165호, 2025.10.1 시행)
 * 화면과 분리된 순수 함수만 둔다. 브라우저와 Node 양쪽에서 쓴다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PackRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HARD = 0, MID = 1, GOOD = 2, BEST = 3;
  const GRADES = ['재활용 어려움', '재활용 보통', '재활용 우수', '재활용 최우수'];

  // [계수, 지수] — 별표 1의 7. 페트병 주1)
  const LIGHT = {
    normal: { label: '상압병', k: 0.403, e: -0.375 },
    heat: { label: '내열병', k: 0.585, e: -0.481 },
    pressure: { label: '내압병', k: 0.306, e: -0.355 },
    aseptic: { label: '무균충전병', k: 0.176, e: -0.267 }
  };
  const lightIndex = (type, weightG, volumeMl) =>
    LIGHT[type].k * weightG * Math.pow(volumeMl / 0.9, LIGHT[type].e);
  // 별표 2 제7장: 소수점 셋째 자리에서 버려 둘째 자리까지만 쓴다. 1.009는 1.00이므로 '1 이하'다.
  const officialIndex = (type, weightG, volumeMl) =>
    Math.floor(lightIndex(type, weightG, volumeMl) * 100 + 1e-9) / 100;
  // 지수가 1이 되는 빈 병 무게(g)
  const maxWeight = (type, volumeMl) =>
    1 / (LIGHT[type].k * Math.pow(volumeMl / 0.9, LIGHT[type].e));

  const o = (v, label, extra) => Object.assign({ v, label }, extra);
  // to: 이 선택지로 바꾸라는 안내, from: 지금 선택이 특정 값일 때 쓰는 안내, only: 지금 선택이 이 값들일 때만 권함
  const r = (part, g, why, extra) => Object.assign({ part, g, why }, extra);

  /* ---------- 페트병 ---------- */
  const hasLabel = a => a.label === 'light' || a.label === 'heavy';
  const pet = {
    id: 'pet', name: '페트병', ref: '별표 1의 7',
    fields: [
      { id: 'use', part: '몸체', q: '무엇을 담나요?', fixed: true, options: [
        o('drink', '먹는샘물·음료'), o('other', '그 밖의 제품 (장류, 세제, 화장품 등)')] },
      { id: 'body', part: '몸체', q: '병 몸체의 재질은?', cost: 3, options: [
        o('mono', 'PET 단일재질', { to: '몸체를 PET 단일재질로 바꾸기' }),
        o('petg', 'PET-G(글리콜변성 PET)가 섞임'),
        o('multi', '다른 재질과 겹치거나 섞은 복합재질')] },
      { id: 'color', part: '몸체', q: '병 몸체의 색은?', options: [
        o('clear', '무색 투명', { to: '몸체를 무색으로 바꾸기', note: '빛에 약한 내용물이면 품질 영향을 먼저 확인하세요.' }),
        o('green', '녹색', { to: '몸체를 녹색으로 바꾸기' }), o('etc', '그 밖의 색')] },
      { id: 'light', part: '몸체', q: '빈 병 무게가 기준 이하인가요? (경량화지수)', calc: true,
        when: a => a.use === 'drink' && a.body === 'mono' && a.color === 'clear', options: [
          o('ok', '1 이하', { to: '빈 병 무게를 줄여 경량화지수를 1 이하로 낮추기', note: '강도와 유통 중 파손을 함께 시험하세요.' }),
          o('over', '1 초과')] },
      { id: 'label', part: '라벨', q: '라벨은 어떤 것인가요?', options: [
        o('none', '없음 (소비기한·제조일자만 인쇄한 경우 포함)', { to: '라벨 없애기', from: { print: '몸체 인쇄 없애기' }, note: '법정 표시사항을 옮길 자리를 먼저 정하세요.' }),
        o('cap', '병마개에 붙은 라벨만 사용', { to: '라벨을 병마개 부착형으로 바꾸기' }),
        o('light', '물에 뜨는 합성수지 (비중 1 미만: PE, PP 등)', { to: '라벨을 물에 뜨는 재질(비중 1 미만)로 바꾸기' }),
        o('heavy', '물에 가라앉는 합성수지 (비중 1 이상: PET, PS 등)'),
        o('ink', '병과 같은 PET + 비접착 + 열알칼리성 분리 잉크', { to: '라벨을 비접착 PET + 열알칼리성 분리 잉크로 바꾸기' }),
        o('print', '병에 직접 인쇄'),
        o('bad', 'PVC, 종이 등 합성수지가 아닌 재질, 금속이 섞인 재질'),
        o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true })] },
      { id: 'glue', part: '라벨', q: '라벨을 어떻게 붙이나요?', when: hasLabel, options: [
        o('none', '접착제 없음', { to: '접착제 없이 끼우는 방식으로 바꾸기' }),
        o('tiny', '열알칼리성 분리 접착제, 라벨 면적의 0.5% 미만', { to: '열알칼리성 분리 접착제를 라벨 면적의 0.5% 미만으로 줄이기' }),
        o('limit', '열알칼리성 분리 접착제, 병 면적 20% 이하이고 라벨 면적 60% 이하', { to: '열알칼리성 분리 접착제를 쓰고 도포 면적을 병의 20%·라벨의 60% 이하로 맞추기' }),
        o('over', '열알칼리성 분리 접착제, 위 면적을 넘음', { to: '접착제를 열알칼리성 분리 접착제로 바꾸기' }),
        o('fixed', '열알칼리성으로 분리되지 않는 접착제')] },
      { id: 'tear', part: '라벨', q: '손으로 쉽게 뗄 수 있나요?', when: hasLabel,
        help: '절취선이 있거나, 접착제를 바를 때 가장자리를 비워 둔 구조', options: [
          o('yes', '예', { to: '라벨에 절취선을 넣거나 가장자리에 접착제를 바르지 않기' }), o('no', '아니요')] },
      { id: 'cap', part: '마개·부속', q: '마개와 부속(손잡이, 펌프 등) 중 가장 불리한 것은?', options: [
        o('light', '물에 뜨는 합성수지 (비중 1 미만: PE, PP 등)', { to: '마개·부속을 물에 뜨는 합성수지(PE, PP 등)로 바꾸기' }),
        o('pet', '무색 PET 단일재질', { to: '마개·부속을 무색 PET 단일재질로 바꾸기' }),
        o('part', '금속 등이 들어 있지만 전체 비중이 1 미만', { to: 'PVC가 아니라면 부속 전체 비중을 1 미만으로 낮추기', only: ['bad'] }),
        o('sep', '합성수지가 아닌 부분을 병과 마개에서 모두 분리 가능', { to: 'PVC가 아니라면 그 부분을 병과 마개에서 분리되게 만들기', only: ['bad'] }),
        o('lid', '완전히 떼어내야 쓸 수 있는 속마개(리드)'),
        o('heavy', '물에 가라앉는 합성수지 (비중 1 이상)'),
        o('bad', 'PVC 또는 합성수지가 아닌 재질'),
        o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true })] }
    ],
    judge(a) {
      const out = [];
      if (a.body === 'petg') out.push(r('몸체', HARD, 'PET-G가 섞이면 재활용이 어려운 재질입니다.'));
      else if (a.body === 'multi') out.push(r('몸체', HARD, '페트병 몸체가 복합재질이면 재활용이 어렵습니다.'));
      else if (a.color === 'clear') {
        if (a.use === 'drink' && a.light === 'over') out.push(r('몸체', GOOD, '무색 단일재질이지만 경량화지수가 1을 넘어 최우수는 될 수 없습니다.'));
        else out.push(r('몸체', BEST, a.use === 'drink' ? '무색 단일재질이고 경량화지수도 1 이하입니다.' : '무색 단일재질입니다.'));
      } else if (a.color === 'green' && a.use === 'other') out.push(r('몸체', MID, '먹는샘물·음료가 아닌 녹색 단일재질은 보통입니다.'));
      else out.push(r('몸체', HARD, a.use === 'drink' ? '먹는샘물·음료 병은 색이 있으면 재활용 어려움입니다.' : '녹색이 아닌 유색 병은 재활용 어려움입니다.'));

      out.push((() => {
        const L = (g, w) => r('라벨', g, w);
        switch (a.label) {
          case 'none': return L(BEST, '라벨이 없습니다.');
          case 'cap': return L(BEST, '병마개 부착 라벨만 사용합니다.');
          case 'ink': return L(GOOD, '몸체와 같은 재질이고 잉크가 재활용 공정에서 분리됩니다.');
          case 'print': return L(HARD, '몸체에 직접 인쇄하면 잉크가 재생원료에 섞입니다.');
          case 'bad': return L(HARD, 'PVC·비합성수지·금속혼입 라벨은 재활용을 어렵게 합니다.');
          case 'law': return L(MID, '법정 안전 포장이라 분리할 수 없는 경우는 보통으로 봅니다.');
        }
        if (a.glue === 'fixed') return L(HARD, '접착제가 열알칼리 세척에서 떨어지지 않습니다.');
        if (a.label === 'heavy') return a.tear === 'yes'
          ? L(MID, '물에 가라앉아 병 조각과 섞이기 쉽지만 손으로 뗄 수 있습니다.')
          : L(HARD, '물에 가라앉는 라벨인데 손으로 떼기 어렵습니다.');
        if (a.glue === 'over') return L(MID, '접착제 도포 면적이 기준(병 20%, 라벨 60%)을 넘습니다.');
        if (a.tear === 'no') return L(MID, '물에 뜨는 라벨이지만 손으로 쉽게 뗄 구조가 없습니다.');
        return a.glue === 'limit' ? L(GOOD, '손으로 뗄 수 있고 접착 면적이 기준 이하입니다.')
          : L(BEST, '손으로 뗄 수 있고 접착제가 없거나 아주 적습니다.');
      })());

      const C = { light: [GOOD, '물에 떠서 병 조각과 분리됩니다.'], pet: [GOOD, '병과 같은 무색 PET입니다.'],
        part: [MID, '합성수지가 아닌 재질이 들어 있지만 물에 뜹니다.'], sep: [MID, '합성수지가 아닌 부분을 분리할 수 있습니다.'],
        lid: [MID, '완전히 떼어내야 쓸 수 있는 속마개입니다.'], heavy: [HARD, '물에 가라앉아 병 조각과 분리되지 않습니다.'],
        bad: [HARD, 'PVC 또는 합성수지가 아닌 재질입니다.'], law: [MID, '법정 안전 포장이라 분리할 수 없는 경우는 보통으로 봅니다.'] }[a.cap];
      // 마개는 최우수 구분이 없으므로 '우수'여도 전체 최우수를 막지 않는다(별표 1 평가 기준 바목 예시1).
      out.push(r('마개·부속', C[0], C[1], { neutral: C[0] === GOOD }));
      return out;
    }
  };

  /* ---------- 용기·트레이 ---------- */
  const isSeparate = v => v === 'same' || v === 'plastic' || v === 'non';
  const attach = (id, part, q, isLid) => [
    { id, part, q, options: [
      o('none', '없음', { to: `${part} 없애기`, from: { print: '몸체 인쇄 없애기' }, note: isLid ? '밀봉과 위생에 문제가 없는지 확인하세요.' : '법정 표시사항을 옮길 자리를 먼저 정하세요.' }),
      ...(isLid ? [] : [o('print', '용기에 직접 인쇄', { to: '라벨 대신 용기에 직접 인쇄하기' })]),
      o('same', '용기와 같은 재질 (PE·PP끼리는 같은 재질로 봄)', { to: `${part} 재질을 용기와 같게 맞추기 (PE·PP끼리는 가능)`, from: { print: '직접 인쇄 대신 용기와 같은 재질의 라벨 쓰기' } }),
      o('plastic', '용기와 다른 합성수지', { to: `${part} 재질을 다른 합성수지로 바꾸기`, from: { print: '직접 인쇄 대신 합성수지 라벨 쓰기' } }),
      o('non', '종이·알루미늄 등 합성수지가 아닌 재질 포함'),
      o('pvc', 'PVC 계열'),
      ...(isLid ? [o('peel', '완전히 떼어내야 쓸 수 있는 속마개(리드), 빨대 없음')] : []),
      o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true })] },
    { id: id + 'Join', part, q: `${part}은 어떻게 붙어 있나요?`, when: a => isSeparate(a[id]), options: [
      o('free', '접착 없이 끼우거나 씌움', { to: `${part} 결합을 접착 없이 끼우는 방식으로 바꾸기` }),
      o('peel', '접착했지만 손으로 남김없이 분리됨', { to: `${part}을 손으로 남김없이 분리되게 만들기` }),
      o('stuck', '도구 없이는 분리하기 어렵거나 일부가 남음')] },
    ...(isLid ? [{ id: 'straw', part, q: '빨대가 붙어 있나요?', when: a => a.lid === 'non', options: [
      o('no', '아니요', { to: '붙어 있는 빨대 없애기' }), o('yes', '예')] }] : [])
  ];
  const tray = {
    id: 'tray', name: '용기·트레이 (컵, 통, 도시락 등)', ref: '별표 1의 8',
    fields: [
      { id: 'body', part: '몸체', q: '용기 몸체의 재질은?', cost: 3, help: '페트병과 스티로폼 같은 발포합성수지는 제외합니다.', options: [
        o('petClear', 'PET 단일재질, 무색', { to: '몸체를 무색 PET 단일재질로 바꾸기' }), o('petColor', 'PET, 색 있음'),
        o('mono', 'PP·PE·PS 등 PET가 아닌 단일재질', { to: '몸체를 PP·PE 등 단일재질로 바꾸기', note: '산소·수분 차단이 필요한 내용물이면 보존성을 확인하세요.' }),
        o('bio', '생분해성수지'), o('multi', '두 가지 이상의 합성수지를 겹친 복합재질', { to: '몸체를 합성수지끼리만 겹친 재질로 바꾸기', only: ['mixStuck'] }),
        o('mixSep', '합성수지 + 다른 재질, 서로 분리 가능', { to: '몸체의 다른 재질을 합성수지와 분리되게 만들기', only: ['mixStuck'] }),
        o('mixStuck', '합성수지 + 다른 재질, 분리 불가 (탄산칼슘·미네랄 혼합 포함)'),
        o('petg', 'PET-G가 섞임'), o('pvc', 'PVC 계열')] },
      ...attach('label', '라벨', '라벨이나 인쇄는?', false),
      ...attach('lid', '뚜껑·부속', '뚜껑, 리드, 부속은?', true)
    ],
    judge(a) {
      const B = { petClear: [BEST, '무색 PET 단일재질입니다.'], petColor: [HARD, '색이 있는 PET 용기는 재활용 어려움입니다.'],
        mono: [GOOD, '단일재질입니다.'], bio: [MID, '생분해성수지는 용이한 재질에서 제외됩니다.'],
        multi: [MID, '합성수지끼리의 복합재질은 보통 이하입니다.'], mixSep: [MID, '다른 재질이 있지만 분리할 수 있습니다.'],
        mixStuck: [HARD, '합성수지와 다른 재질을 분리할 수 없습니다.'], petg: [HARD, 'PET-G가 섞이면 재활용이 어렵습니다.'],
        pvc: [HARD, 'PVC 계열은 재활용이 어렵습니다.'] }[a.body];
      const fam = a.body.startsWith('pet') && a.body !== 'petg' ? 'pet' : (a.body === 'mono' || a.body === 'bio' ? 'mono' : 'multi');
      const one = (id, part) => {
        const v = a[id], j = a[id + 'Join'], R = (g, w) => r(part, g, w);
        if (v === 'none') return fam === 'multi' ? R(MID, '없습니다. 다만 몸체가 복합재질이라 보통이 한계입니다.') : R(BEST, '없습니다.');
        if (v === 'pvc') return R(HARD, 'PVC 계열은 재활용을 어렵게 합니다.');
        if (v === 'law') return R(MID, '법정 안전 포장이라 분리할 수 없는 경우는 보통으로 봅니다.');
        if (v === 'peel') return R(MID, '완전히 떼어내야 쓸 수 있는 속마개입니다.');
        if (v === 'print') return fam === 'mono' ? R(GOOD, 'PET가 아닌 단일재질은 직접 인쇄가 허용됩니다.') : R(MID, '직접 인쇄는 보통입니다.');
        if (id === 'lid' && v === 'non' && a.straw === 'yes') return R(HARD, '합성수지가 아닌 재질이 든 뚜껑에 빨대가 붙어 있습니다.');
        if (v !== 'same' && j === 'stuck') return R(HARD, '몸체와 다른 재질인데 분리할 수 없습니다.');
        if (fam === 'multi') return R(MID, '몸체가 복합재질이라 보통이 한계입니다.');
        if (fam === 'pet') return j === 'free' ? R(GOOD, '접착하지 않았습니다.') : R(MID, 'PET 용기에 접착한 경우는 보통입니다.');
        if (v === 'same') return R(GOOD, '몸체와 같은 재질입니다.');
        return v === 'plastic' ? R(GOOD, '다른 합성수지지만 분리할 수 있습니다.') : R(MID, '합성수지가 아닌 재질이지만 분리할 수 있습니다.');
      };
      return [r('몸체', B[0], B[1]), one('label', '라벨'), one('lid', '뚜껑·부속')];
    }
  };

  /* ---------- 필름·시트 ---------- */
  const film = {
    id: 'film', name: '필름·시트 (봉지, 파우치, 랩 등)', ref: '별표 1의 9',
    fields: [
      { id: 'body', part: '몸체', q: '필름 몸체의 재질은?', cost: 3, options: [
        o('mono', '합성수지 단일재질', { to: '필름을 단일재질로 바꾸기', note: '산소·수분 차단과 밀봉 강도를 확인하세요.' }),
        o('multi', '두 가지 이상의 합성수지를 겹침', { to: '필름을 합성수지끼리만 겹친 재질로 바꾸기', only: ['mix'] }),
        o('alThin', '알루미늄 포함, 알루미늄 두께 50㎛ 이하', { to: '알루미늄이 문제라면 두께를 50㎛ 이하로 줄이기', only: ['mix'] }),
        o('bio', '생분해성수지'),
        o('mix', '종이 등 다른 재질 포함, 또는 알루미늄 50㎛ 초과 (탄산칼슘·미네랄 혼합 포함)'), o('pvc', 'PVC 계열')] },
      { id: 'att', part: '라벨·마개·부속', q: '라벨, 마개, 부속 중 가장 불리한 것은?', options: [
        o('none', '없음', { to: '라벨·부속 없애기', note: '법정 표시사항을 옮길 자리를 먼저 정하세요.' }),
        o('print', '필름에 직접 인쇄', { to: '라벨 대신 필름에 직접 인쇄하기' }),
        o('plastic', '합성수지 재질', { to: '라벨·부속을 합성수지로 바꾸기' }),
        o('sep', '종이·금속 등 다른 재질, 분리 가능', { to: '라벨·부속을 손으로 남김없이 분리되게 만들기', only: ['stuck'] }),
        o('stuck', '종이·금속 등 다른 재질, 분리 불가'), o('pvc', 'PVC 계열'),
        o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true })] }
    ],
    judge(a) {
      const B = { mono: [GOOD, '단일재질입니다.'], multi: [MID, '합성수지끼리의 복합재질은 보통입니다.'],
        alThin: [MID, '알루미늄이 50㎛ 이하이면 보통입니다.'], bio: [MID, '생분해성수지는 용이한 재질에서 제외됩니다.'],
        mix: [HARD, '합성수지가 아닌 재질이 복합되어 있습니다.'], pvc: [HARD, 'PVC 계열은 재활용이 어렵습니다.'] }[a.body];
      const T = { none: [GOOD, '없습니다.'], print: [GOOD, '필름은 직접 인쇄가 허용됩니다.'], plastic: [GOOD, '합성수지 재질입니다.'],
        sep: [MID, '다른 재질이지만 분리할 수 있습니다.'], stuck: [HARD, '다른 재질인데 분리할 수 없습니다.'],
        pvc: [HARD, 'PVC 계열은 재활용을 어렵게 합니다.'], law: [MID, '법정 안전 포장이라 분리할 수 없는 경우는 보통으로 봅니다.'] }[a.att];
      return [r('몸체', B[0], B[1]), r('라벨·마개·부속', T[0], T[1])];
    }
  };

  /* ---------- 폴리스티렌페이퍼 ---------- */
  const LAW = '법정 안전 포장이라 분리할 수 없는 경우는 보통으로 봅니다.';
  const psp = {
    id: 'psp', name: '폴리스티렌페이퍼 (컵라면 용기, 고기·생선 받침 등)', ref: '별표 1의 6',
    notice: '정부가 컵라면 용기의 재활용 등급을 낮추는 방안을 검토한다고 2026년 12월에 보도되었습니다. 앞으로 판정이 달라질 수 있습니다.',
    fields: [
      { id: 'body', part: '몸체', q: '용기 몸체는 어떤 것인가요?', cost: 3, help: '종이로 만든 컵은 해당하지 않습니다. 둘 이상 해당하면 아래쪽 항목을 고르세요.', options: [
        o('white', '백색 폴리스티렌페이퍼 단일재질', { to: '몸체를 백색 단일재질로 바꾸기' }),
        o('sep', '다른 재질과 결합, 서로 분리 가능', { to: '몸체의 다른 재질을 분리되게 만들기', only: ['stuck'] }),
        o('color', '백색이 아닌 색'),
        o('stuck', '다른 재질과 결합, 분리 불가')] },
      { id: 'att', part: '라벨·뚜껑·부속', q: '라벨, 인쇄, 뚜껑, 부속 중 가장 불리한 것은?', options: [
        o('none', '없음', { to: '라벨·뚜껑·부속 없애기', from: { print: '몸체 인쇄 없애기' }, note: '법정 표시사항, 밀봉, 위생을 먼저 확인하세요.' }),
        o('sameSep', '몸체와 같은 재질, 분리 가능', { to: '라벨·뚜껑·부속을 몸체와 같은 재질로 하고 분리되게 만들기', from: { print: '직접 인쇄 대신 몸체와 같은 재질의 분리되는 라벨 쓰기', sameStuck: '라벨·뚜껑·부속을 손으로 남김없이 분리되게 만들기' } }),
        o('diffSep', '몸체와 다른 재질, 분리 가능', { to: '라벨·뚜껑·부속을 손으로 남김없이 분리되게 만들기', from: { pvc: '라벨·뚜껑·부속을 PVC가 아닌 분리되는 재질로 바꾸기', print: '직접 인쇄 대신 분리되는 라벨 쓰기', sameStuck: '라벨·뚜껑·부속을 분리되는 다른 재질로 바꾸기' } }),
        o('part', '필수 표시사항만 몸체에 인쇄', { to: '라벨 대신 필수 표시사항만 몸체에 인쇄하기', from: { print: '몸체 인쇄를 필수 표시사항만으로 줄이기' } }),
        o('sameStuck', '몸체와 같은 재질, 분리 불가', { to: '라벨·뚜껑·부속을 몸체와 같은 재질로 바꾸기', from: { print: '직접 인쇄 대신 몸체와 같은 재질의 라벨 쓰기' } }),
        o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true }),
        o('print', '몸체에 직접 인쇄 (필수 표시사항을 넘는 인쇄)'),
        o('diffStuck', '몸체와 다른 재질, 분리 불가'), o('pvc', 'PVC 계열')] }
    ],
    judge(a) {
      const B = { white: [BEST, '백색 단일재질입니다.'], sep: [MID, '다른 재질이 있지만 분리할 수 있습니다.'],
        color: [HARD, '백색이 아니면 재활용 어려움입니다.'], stuck: [HARD, '다른 재질을 분리할 수 없습니다.'] }[a.body];
      const T = { none: [BEST, '없습니다.'], sameSep: [BEST, '몸체와 같은 재질이고 분리할 수 있습니다.'],
        diffSep: [GOOD, '다른 재질이지만 분리할 수 있습니다.'], part: [GOOD, '필수 표시사항만 인쇄했습니다.'],
        sameStuck: [MID, '같은 재질이지만 분리할 수 없습니다.'], law: [MID, LAW],
        print: [HARD, '몸체에 직접 인쇄하면 재활용 어려움입니다.'], diffStuck: [HARD, '다른 재질인데 분리할 수 없습니다.'],
        pvc: [HARD, 'PVC 계열은 재활용을 어렵게 합니다.'] }[a.att];
      return [r('몸체', B[0], B[1]), r('라벨·뚜껑·부속', T[0], T[1])];
    }
  };

  /* ---------- 일반 발포합성수지 ---------- */
  const foam = {
    id: 'foam', name: '스티로폼 등 발포합성수지 (상자, 완충재 등)', ref: '별표 1의 5',
    fields: [
      { id: 'body', part: '몸체', q: '몸체는 어떤 것인가요?', cost: 3, help: '발포 폴리스티렌(EPS), 발포 폴리에틸렌(EPE), 발포 폴리프로필렌(EPP) 등입니다. 둘 이상 해당하면 아래쪽 항목을 고르세요.', options: [
        o('white', '백색 단일재질', { to: '몸체를 백색 단일재질로 바꾸기' }),
        o('black', '검은색 EPE 또는 EPP'),
        o('sep', '다른 재질과 결합, 서로 분리 가능', { to: '몸체의 다른 재질을 분리되게 만들기', only: ['stuck'] }),
        o('color', '그 밖의 색 (검은색 EPS 포함)'),
        o('stuck', '다른 재질과 결합, 분리 불가')] },
      { id: 'att', part: '라벨·마개·부속', q: '라벨, 테이프, 인쇄, 부속 중 가장 불리한 것은?', options: [
        o('none', '없음', { to: '라벨·부속 없애기', from: { print: '몸체 인쇄 없애기' }, note: '법정 표시사항을 옮길 자리를 먼저 정하세요.' }),
        o('same', '몸체와 같은 재질', { to: '라벨·부속을 몸체와 같은 재질로 바꾸기', from: { print: '직접 인쇄 대신 몸체와 같은 재질의 라벨 쓰기' } }),
        o('part', '필수 표시사항만 몸체에 인쇄', { to: '라벨 대신 필수 표시사항만 몸체에 인쇄하기', from: { print: '몸체 인쇄를 필수 표시사항만으로 줄이기' } }),
        o('sign', '몸체와 다른 재질, 분리 가능하고 분리배출 안내 문구 있음', { to: '라벨·부속을 분리되게 하고 떼어서 버리라는 안내 문구 넣기', from: { pvc: '라벨·부속을 PVC가 아닌 분리되는 재질로 바꾸고 떼어서 버리라는 안내 문구 넣기', noSign: '라벨·부속을 떼어서 버리라는 안내 문구 넣기', print: '직접 인쇄 대신 분리되는 라벨을 쓰고 떼어서 버리라는 안내 문구 넣기' } }),
        o('noSign', '몸체와 다른 재질, 분리 가능하지만 안내 문구 없음', { to: '라벨·부속을 손으로 남김없이 분리되게 만들기', from: { pvc: '라벨·부속을 PVC가 아닌 분리되는 재질로 바꾸기', print: '직접 인쇄 대신 분리되는 라벨 쓰기' } }),
        o('law', '법정 어린이보호·특수·안전 포장이라 분리 불가', { lock: true }),
        o('print', '몸체에 직접 인쇄 (필수 표시사항을 넘는 인쇄)'),
        o('stuck', '몸체와 다른 재질, 분리 불가'), o('pvc', 'PVC 계열')] }
    ],
    judge(a) {
      const B = { white: [GOOD, '백색 단일재질입니다.'], black: [MID, '검은색 EPE·EPP는 보통입니다.'],
        sep: [MID, '다른 재질이 있지만 분리할 수 있습니다.'], color: [HARD, '백색이 아니면 재활용 어려움입니다.'],
        stuck: [HARD, '다른 재질을 분리할 수 없습니다.'] }[a.body];
      const T = { none: [GOOD, '없습니다.'], same: [GOOD, '몸체와 같은 재질입니다.'], part: [GOOD, '필수 표시사항만 인쇄했습니다.'],
        sign: [GOOD, '분리할 수 있고 분리배출 안내 문구가 있습니다.'], noSign: [MID, '분리할 수 있지만 분리배출 안내 문구가 없습니다.'],
        law: [MID, LAW], print: [HARD, '몸체에 직접 인쇄하면 재활용 어려움입니다.'],
        stuck: [HARD, '다른 재질인데 분리할 수 없습니다.'], pvc: [HARD, 'PVC 계열은 재활용을 어렵게 합니다.'] }[a.att];
      return [r('몸체', B[0], B[1]), r('라벨·마개·부속', T[0], T[1])];
    }
  };

  const TYPES = { pet, tray, film, psp, foam };
  const visible = (t, a) => t.fields.filter(f => !f.when || f.when(a));
  const option = (f, v) => f.options.find(x => x.v === v);

  function evaluate(typeId, answers) {
    const t = TYPES[typeId], fields = visible(t, answers);
    const missing = fields.filter(f => !option(f, answers[f.id])).map(f => f.id);
    if (missing.length) return { complete: false, missing };
    const parts = t.judge(answers);
    const grade = Math.min(...parts.map(p => (p.neutral ? BEST : p.g)));
    return { complete: true, grade, name: GRADES[grade], parts };
  }

  /* 등급과 별개로 쓰면 안 되는 재질·구조. 근거: 포장재의 재질·구조 기준 제3조 (환경부고시 제2025-165호, 2025.10.1 시행)
   * sure가 false면 선택지에 다른 재질도 섞여 있어 '해당한다면'으로만 알린다. */
  function banned(typeId, a) {
    const t = TYPES[typeId], out = [];
    if (typeId === 'pet' && a.use === 'drink') {
      if (a.color && a.color !== 'clear') out.push({ id: 'color', sure: true, what: '먹는샘물·음료에는 색이 있는 페트병을 쓸 수 없습니다.' });
      if (hasLabel(a) && a.glue === 'fixed') out.push({ id: 'glue', sure: true, what: '먹는샘물·음료 페트병에는 열알칼리성으로 분리되지 않는 접착제를 쓸 수 없습니다.' });
    }
    const shown = visible(t, a);
    if (shown.some(f => a[f.id] === 'pvc')) out.push({ id: 'pvc', sure: true, pvc: true, what: 'PVC 계열 포장재는 쓸 수 없습니다. PVC로 겹치거나 수축포장하거나 코팅한 것과 라벨도 포함됩니다.' });
    else if (typeId === 'pet' && (a.label === 'bad' || a.cap === 'bad')) out.push({ id: 'pvc', sure: false, pvc: true, what: '고르신 라벨이나 마개·부속이 PVC 계열이라면 쓸 수 없습니다. 종이나 금속이라면 여기에 해당하지 않습니다.' });
    return out;
  }

  /* 아직 확정되지 않은 금지 예고: 페트 용기와 금속을 도구 없이는 분리하기 어렵게 결합한 재질 (2026.8.10 입법예고) */
  const metalNotice = (typeId, a) => typeId === 'pet' && ['part', 'bad'].includes(a.cap);

  /* 목표 등급마다 비용이 가장 작은 변경 조합을 전수 탐색한다.
   * 비용: 몸체 재질 3, 그 밖의 변경 1. 실제 금액이 아니라 '바꿀 것이 적은 순서'를 위한 가중치다. */
  function improve(typeId, answers, perGrade = 4) {
    const t = TYPES[typeId], now = evaluate(typeId, answers);
    if (!now.complete) return [];
    const seen = visible(t, answers).map(f => f.id), best = {};
    const walk = (i, a, cost, changes) => {
      if (i === t.fields.length) {
        const g = evaluate(typeId, a).grade;
        if (g <= now.grade) return;
        const b = best[g];
        if (!b || cost < b.cost) best[g] = { cost, list: [{ changes, answers: a }] };
        else if (cost === b.cost) b.list.push({ changes, answers: a });
        return;
      }
      const f = t.fields[i];
      if (f.when && !f.when(a)) { const n = { ...a }; delete n[f.id]; return walk(i + 1, n, cost, changes); }
      const cur = seen.includes(f.id) ? option(f, answers[f.id]) : null;
      if (cur) walk(i + 1, { ...a, [f.id]: cur.v }, cost, changes);
      if (f.fixed || (cur && cur.lock)) return;
      for (const x of f.options) {
        if (cur && (x.v === cur.v || (x.only && !x.only.includes(cur.v)))) continue;
        // 변경 때문에 새로 생긴 질문은 가장 불리한 답(to 없음)을 비용 없이 가정한다. 그래야 불필요한 변경을 권하지 않는다.
        if (!x.to) { if (!cur) walk(i + 1, { ...a, [f.id]: x.v }, cost, changes); continue; }
        walk(i + 1, { ...a, [f.id]: x.v }, cost + (f.cost || 1),
          changes.concat({ field: f.id, part: f.part, value: x.v, to: (cur && x.from && x.from[cur.v]) || x.to, note: x.note || '' }));
      }
    };
    walk(0, {}, 0, []);
    const grades = Object.keys(best).map(Number).sort((x, y) => x - y);
    // 더 적게 바꿔 더 높은 등급이 되는 방법이 있으면 낮은 등급의 방법은 보여 주지 않는다.
    return grades.filter(g => !grades.some(h => h > g && best[h].cost < best[g].cost))
      .map(g => ({ grade: g, name: GRADES[g], cost: best[g].cost, total: best[g].list.length, plans: best[g].list.slice(0, perGrade) }));
  }

  return { TYPES, GRADES, LIGHT, lightIndex, officialIndex, maxWeight, visible, evaluate, banned, metalNotice, improve };
});
