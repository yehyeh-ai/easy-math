/**
 * 輕鬆算數題庫生成模組
 * 三種難度：輕鬆熱身（easy）、日常進階（medium）、腦力挑戰（hard）
 */
(function (global) {
  'use strict';

  const ITEMS = [
    { id: 'apple', name: '紅蘋果', unit: '顆', img: './assets/images/item-apple.jpg' },
    { id: 'orange', name: '橘子', unit: '顆', img: './assets/images/item-orange.jpg' },
    { id: 'banana', name: '香蕉', unit: '串', img: './assets/images/item-banana.jpg' },
    { id: 'strawberry', name: '草莓', unit: '顆', img: './assets/images/item-strawberry.jpg' },
    { id: 'watermelon', name: '西瓜', unit: '片', img: './assets/images/item-watermelon.jpg' },
    { id: 'teacup', name: '熱茶', unit: '杯', img: './assets/images/item-teacup.jpg' }
  ];

  const DIFFICULTY_META = {
    easy: {
      key: 'easy',
      label: '輕鬆熱身',
      rounds: 10
    },
    medium: {
      key: 'medium',
      label: '日常進階',
      rounds: 10
    },
    hard: {
      key: 'hard',
      label: '腦力挑戰',
      rounds: 10
    }
  };

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickOne(arr) {
    return arr[randInt(0, arr.length - 1)];
  }

  function pickTwoDistinct(arr) {
    const first = pickOne(arr);
    const rest = arr.filter(function (x) { return x.id !== first.id; });
    return [first, pickOne(rest)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * 產生 4 個不重複且合理的選項（包含正確答案，皆 >= 0）
   */
  function buildOptions(answer, stepList) {
    const set = new Set([answer]);
    const offsets = shuffle(stepList || [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10]);

    for (let i = 0; i < offsets.length && set.size < 4; i++) {
      const candidate = answer + offsets[i];
      if (candidate >= 0 && candidate !== answer) {
        set.add(candidate);
      }
    }

    let extra = 1;
    while (set.size < 4) {
      if (answer + extra >= 0) set.add(answer + extra);
      extra += 1;
    }

    return shuffle(Array.from(set));
  }

  // ===== 難度一：輕鬆熱身（20 以內看圖加減）=====
  function makeEasyQuestion(index) {
    const item = pickOne(ITEMS);
    // 前半段與多數題目為視覺數數，穿插柔和加減
    const isAdd = index % 2 === 0 ? true : Math.random() < 0.55;

    if (isAdd) {
      const a = randInt(2, 8);
      const b = randInt(1, Math.min(8, 16 - a));
      const ans = a + b;
      const promptText = `桌上有 ${a} ${item.unit}${item.name}，又放了 ${b} ${item.unit}，一共有幾${item.unit}？`;
      const speechText = `桌上有 ${a} ${item.unit}${item.name}，又放了 ${b} ${item.unit}，請問一共有幾${item.unit}？`;
      const countSequence = [];
      for (let k = 1; k <= b; k++) {
        countSequence.push(a + k);
      }
      const hintText = `左邊有 ${a} ${item.unit}，接著再往後數 ${b} ${item.unit}：${countSequence.join('、')}，答案是 ${ans}。`;

      return {
        signature: `easy-add-${a}-${b}-${item.id}`,
        badge: '看圖算算看',
        promptText,
        speechText,
        equation: `${a} + ${b} = ?`,
        hintText,
        answer: ans,
        unit: item.unit,
        options: buildOptions(ans, [-3, -2, -1, 1, 2, 3, 4]),
        visual: {
          mode: 'count-add',
          item,
          countA: a,
          countB: b
        }
      };
    } else {
      const total = randInt(5, 12);
      const sub = randInt(1, total - 1);
      const ans = total - sub;
      const promptText = `原本有 ${total} ${item.unit}${item.name}，拿走了 ${sub} ${item.unit}，還剩下幾${item.unit}？`;
      const speechText = `原本有 ${total} ${item.unit}${item.name}，拿走了 ${sub} ${item.unit}，請問還剩下幾${item.unit}？`;
      const hintText = `畫上斜線的是拿走的 ${sub} ${item.unit}，只要數一數清楚剩下的，共有 ${ans} ${item.unit}。`;

      return {
        signature: `easy-sub-${total}-${sub}-${item.id}`,
        badge: '看圖減減看',
        promptText,
        speechText,
        equation: `${total} − ${sub} = ?`,
        hintText,
        answer: ans,
        unit: item.unit,
        options: buildOptions(ans, [-3, -2, -1, 1, 2, 3, 4]),
        visual: {
          mode: 'count-sub',
          item,
          total,
          removed: sub
        }
      };
    }
  }

  // ===== 難度二：日常進階（50 以內加減與買菜算帳）=====
  function makeMediumQuestion(index) {
    const type = index % 3;

    if (type === 0) {
      // 買兩種水果算總價（友善整數，50 以內）
      const pair = pickTwoDistinct(ITEMS);
      const p1 = pickOne([10, 12, 15, 18, 20, 22, 25]);
      const p2 = pickOne([8, 10, 12, 15, 18, 20, 25]);
      const ans = p1 + p2;
      const promptText = `買${pair[0].name}花了 ${p1} 元，再買${pair[1].name}花了 ${p2} 元，一共要付多少元？`;
      const speechText = `買${pair[0].name}花了 ${p1} 元，再買${pair[1].name}花了 ${p2} 元，請問一共要付多少元？`;
      const p1Ones = p1 % 10;
      const p2Ones = p2 % 10;
      const tens = Math.floor(p1 / 10) * 10 + Math.floor(p2 / 10) * 10;
      const ones = p1Ones + p2Ones;
      const hintText = ones === 0
        ? `兩個都是整十，直接算 ${p1} + ${p2} = ${ans} 元。`
        : `先把十位相加 ${Math.floor(p1 / 10) * 10} + ${Math.floor(p2 / 10) * 10} = ${tens}，再加上個位 ${p1Ones} + ${p2Ones} = ${ones}，合起來是 ${ans} 元。`;

      return {
        signature: `med-shop-${p1}-${p2}`,
        badge: '買菜算帳',
        promptText,
        speechText,
        equation: `${p1} + ${p2} = ?`,
        hintText,
        answer: ans,
        unit: '元',
        options: buildOptions(ans, [-10, -5, -2, -1, 1, 2, 5, 10]),
        visual: {
          mode: 'scene-pair',
          operator: '+',
          left: { item: pair[0], tag: `${p1} 元` },
          right: { item: pair[1], tag: `${p2} 元` }
        }
      };
    }

    if (type === 1) {
      // 50 以內不複雜二位數加法
      const item = pickOne(ITEMS);
      const a = randInt(12, 32);
      const b = randInt(6, 50 - a);
      const ans = a + b;
      const promptText = `原本有 ${a} ${item.unit}${item.name}，又多準備了 ${b} ${item.unit}，現在共有幾${item.unit}？`;
      const speechText = `${a} 加上 ${b} 等於多少？原本有 ${a} ${item.unit}${item.name}，又多了 ${b} ${item.unit}，共有幾${item.unit}？`;
      const aTens = Math.floor(a / 10) * 10;
      const bTens = Math.floor(b / 10) * 10;
      const hintText = bTens > 0
        ? `可以拆開來算：${aTens} + ${bTens} = ${aTens + bTens}，再加上 ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}。`
        : `從 ${a} 往上加 ${b}，個位數 ${a % 10} 加 ${b} 等於 ${(a % 10) + b}，所以是 ${ans}。`;

      return {
        signature: `med-add-${a}-${b}`,
        badge: '日常加法',
        promptText,
        speechText,
        equation: `${a} + ${b} = ?`,
        hintText,
        answer: ans,
        unit: item.unit,
        options: buildOptions(ans, [-10, -3, -2, -1, 1, 2, 3, 10]),
        visual: {
          mode: 'scene-single',
          item,
          tag: `${a} + ${b}`
        }
      };
    }

    // 50 以內分享減法
    const item = pickOne(ITEMS);
    const total = randInt(24, 50);
    const sub = randInt(8, total - 6);
    const ans = total - sub;
    const promptText = `籃子裡有 ${total} ${item.unit}${item.name}，送給好朋友 ${sub} ${item.unit}，還剩下幾${item.unit}？`;
    const speechText = `籃子裡有 ${total} ${item.unit}${item.name}，送給好朋友 ${sub} ${item.unit}，請問還剩下幾${item.unit}？`;
    const subTens = Math.floor(sub / 10) * 10;
    const subOnes = sub % 10;
    const hintText = subTens > 0
      ? (subOnes === 0
          ? `直接把十位減掉 ${subTens}：${total} 減 ${subTens} 就是 ${ans}。`
          : `先減十位：${total} 減 ${subTens} 等於 ${total - subTens}，再減 ${subOnes} 就是 ${ans}。`)
      : `從 ${total} 往下倒數減掉 ${sub}，結果是 ${ans}。`;

    return {
      signature: `med-sub-${total}-${sub}`,
      badge: '日常減法',
      promptText,
      speechText,
      equation: `${total} − ${sub} = ?`,
      hintText,
      answer: ans,
      unit: item.unit,
      options: buildOptions(ans, [-10, -5, -2, -1, 1, 2, 5, 10]),
      visual: {
        mode: 'scene-single',
        item,
        tag: `剩幾${item.unit}？`
      }
    };
  }

  // ===== 難度三：腦力挑戰（100 以內運算、找零與乘法）=====
  function makeHardQuestion(index) {
    const type = index % 3;

    if (type === 0) {
      // 付 100 元或 50 元找零
      const item = pickOne(ITEMS);
      const pay = Math.random() < 0.7 ? 100 : 50;
      const price = pay === 100
        ? pickOne([25, 32, 35, 38, 42, 45, 48, 55, 62, 65, 68, 75])
        : pickOne([12, 15, 18, 22, 24, 25, 28, 32, 35]);
      const ans = pay - price;
      const promptText = `買${item.name}花了 ${price} 元，付給老闆 ${pay} 元，應該要找回多少元？`;
      const speechText = `買${item.name}花了 ${price} 元，付給老闆 ${pay} 元，請問應該要找回多少元？`;
      const pTens = Math.floor(price / 10) * 10;
      const pOnes = price % 10;
      const hintText = `先算 ${pay} 減 ${pTens} 等於 ${pay - pTens}，再減去 ${pOnes}，所以應找回 ${ans} 元。`;

      return {
        signature: `hard-change-${pay}-${price}`,
        badge: '找零練習',
        promptText,
        speechText,
        equation: `${pay} − ${price} = ?`,
        hintText,
        answer: ans,
        unit: '元',
        options: buildOptions(ans, [-10, -5, -2, -1, 1, 2, 5, 10]),
        visual: {
          mode: 'scene-change',
          item,
          pay,
          price
        }
      };
    }

    if (type === 1) {
      // 日常簡單乘法
      const item = pickOne(ITEMS);
      const unitPrice = pickOne([5, 6, 8, 10, 12, 15, 20, 25]);
      const qty = unitPrice >= 20 ? randInt(2, 4) : randInt(2, 6);
      const ans = unitPrice * qty;
      const promptText = `1 ${item.unit}${item.name}賣 ${unitPrice} 元，買 ${qty} ${item.unit}一共要多少元？`;
      const speechText = `一${item.unit}${item.name}賣 ${unitPrice} 元，買 ${qty} ${item.unit}，請問一共要多少元？`;
      const repeated = Array(qty).fill(unitPrice).join(' + ');
      const hintText = `可以把 ${unitPrice} 元連加 ${qty} 次：${repeated} = ${ans} 元。`;

      return {
        signature: `hard-mul-${unitPrice}-${qty}`,
        badge: '生活乘法',
        promptText,
        speechText,
        equation: `${unitPrice} × ${qty} = ?`,
        hintText,
        answer: ans,
        unit: '元',
        options: buildOptions(ans, [-unitPrice, -10, -5, 5, 10, unitPrice]),
        visual: {
          mode: 'scene-single',
          item,
          tag: `每${item.unit} ${unitPrice} 元 × ${qty}`
        }
      };
    }

    // 100 以內進退位加減
    const item = pickOne(ITEMS);
    const isAdd = Math.random() < 0.5;
    if (isAdd) {
      const a = randInt(26, 58);
      const b = randInt(15, 98 - a);
      const ans = a + b;
      const promptText = `早上收成 ${a} ${item.unit}${item.name}，下午又收成 ${b} ${item.unit}，今天總共有幾${item.unit}？`;
      const speechText = `早上收成 ${a} ${item.unit}${item.name}，下午又收成 ${b} ${item.unit}，請問今天總共有幾${item.unit}？`;
      const aT = Math.floor(a / 10) * 10;
      const bT = Math.floor(b / 10) * 10;
      const hintText = `先加十位 ${aT} + ${bT} = ${aT + bT}，再加個位 ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}，合起來是 ${ans}。`;

      return {
        signature: `hard-add-${a}-${b}`,
        badge: '腦力加法',
        promptText,
        speechText,
        equation: `${a} + ${b} = ?`,
        hintText,
        answer: ans,
        unit: item.unit,
        options: buildOptions(ans, [-10, -5, -2, -1, 1, 2, 5, 10]),
        visual: {
          mode: 'scene-single',
          item,
          tag: `${a} + ${b}`
        }
      };
    } else {
      const total = randInt(52, 96);
      const sub = randInt(16, total - 15);
      const ans = total - sub;
      const promptText = `店裡今天準備了 ${total} ${item.unit}${item.name}，賣出了 ${sub} ${item.unit}，還剩下幾${item.unit}？`;
      const speechText = `店裡今天準備了 ${total} ${item.unit}${item.name}，賣出了 ${sub} ${item.unit}，請問還剩下幾${item.unit}？`;
      const sT = Math.floor(sub / 10) * 10;
      const sO = sub % 10;
      const hintText = sO === 0
        ? `直接把十位減掉 ${sT}：${total} 減 ${sT} 就是 ${ans}。`
        : `先算 ${total} 減 ${sT} 等於 ${total - sT}，再減去 ${sO}，答案是 ${ans}。`;

      return {
        signature: `hard-sub-${total}-${sub}`,
        badge: '腦力減法',
        promptText,
        speechText,
        equation: `${total} − ${sub} = ?`,
        hintText,
        answer: ans,
        unit: item.unit,
        options: buildOptions(ans, [-10, -5, -2, -1, 1, 2, 5, 10]),
        visual: {
          mode: 'scene-single',
          item,
          tag: `${total} − ${sub}`
        }
      };
    }
  }

  function generateRound(difficultyKey) {
    const meta = DIFFICULTY_META[difficultyKey] || DIFFICULTY_META.easy;
    const questions = [];
    const used = new Set();

    let guard = 0;
    while (questions.length < meta.rounds && guard < 120) {
      guard += 1;
      const idx = questions.length;
      let q;
      if (meta.key === 'easy') q = makeEasyQuestion(idx);
      else if (meta.key === 'medium') q = makeMediumQuestion(idx);
      else q = makeHardQuestion(idx);

      if (!used.has(q.signature)) {
        used.add(q.signature);
        questions.push(q);
      }
    }

    return questions;
  }

  global.EasyMathQuestions = {
    DIFFICULTY_META,
    ITEMS,
    generateRound
  };
})(window);
