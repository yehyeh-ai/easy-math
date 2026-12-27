/**
 * 輕鬆算數主控程式
 * 負責畫面切換、全螢幕管理、視覺題卡繪製、作答回饋與語音互動
 */
(function (global) {
  'use strict';

  const PRAISE_LIST = [
    '答對了，真棒！',
    '太厲害了，答對了！',
    '好聰明，完全正確！',
    '算得真準，讚喔！',
    '沒錯，表現得非常好！'
  ];

  const TRY_AGAIN_LIST = [
    '差一點點，再試試看喔！',
    '沒關係，慢慢想一下再選喔！',
    '再算一次看看，您可以的！'
  ];

  const state = {
    currentScreen: 'home', // 'home' | 'game' | 'summary'
    difficulty: 'easy',
    questions: [],
    currentIndex: 0,
    hadWrongOnCurrent: false,
    firstTryCorrectCount: 0,
    isTransitioning: false,
    nextTimerId: null,
    appData: null
  };

  // DOM 參照
  const el = {};

  function cacheElements() {
    el.body = document.body;
    el.btnHub = document.getElementById('btn-hub');
    el.btnHome = document.getElementById('btn-home');
    el.brandBadge = document.getElementById('brand-badge');
    el.progressWrap = document.getElementById('game-progress-wrap');
    el.difficultyPill = document.getElementById('difficulty-pill');
    el.progressText = document.getElementById('progress-text');
    el.progressFill = document.getElementById('progress-fill');

    el.btnTextSize = document.getElementById('btn-text-size');
    el.labelTextSize = document.getElementById('label-text-size');
    el.btnSound = document.getElementById('btn-sound');
    el.iconSound = document.getElementById('icon-sound');
    el.labelSound = document.getElementById('label-sound');
    el.btnVoice = document.getElementById('btn-voice');
    el.iconVoice = document.getElementById('icon-voice');
    el.labelVoice = document.getElementById('label-voice');
    el.btnFullscreen = document.getElementById('btn-fullscreen');
    el.iconFullscreen = document.getElementById('icon-fullscreen');
    el.labelFullscreen = document.getElementById('label-fullscreen');

    el.screenHome = document.getElementById('screen-home');
    el.screenGame = document.getElementById('screen-game');
    el.screenSummary = document.getElementById('screen-summary');

    el.statTodayRounds = document.getElementById('stat-today-rounds');
    el.statTotalCorrect = document.getElementById('stat-total-correct');
    el.modeButtons = document.querySelectorAll('.mode-card');

    el.questionTypeBadge = document.getElementById('question-type-badge');
    el.btnReplayVoice = document.getElementById('btn-replay-voice');
    el.btnHint = document.getElementById('btn-hint');
    el.questionPrompt = document.getElementById('question-prompt');
    el.questionVisual = document.getElementById('question-visual');
    el.questionEquation = document.getElementById('question-equation');
    el.hintBox = document.getElementById('hint-box');
    el.hintText = document.getElementById('hint-text');

    el.feedbackBanner = document.getElementById('feedback-banner');
    el.feedbackIcon = document.getElementById('feedback-icon');
    el.feedbackText = document.getElementById('feedback-text');
    el.btnNextNow = document.getElementById('btn-next-now');
    el.optionsGrid = document.getElementById('options-grid');

    el.summaryHeadline = document.getElementById('summary-headline');
    el.summarySubtext = document.getElementById('summary-subtext');
    el.summaryCompleted = document.getElementById('summary-completed');
    el.summaryFirstTry = document.getElementById('summary-first-try');
    el.summaryTodayTotal = document.getElementById('summary-today-total');
    el.btnPlayAgain = document.getElementById('btn-play-again');
    el.btnChooseMode = document.getElementById('btn-choose-mode');

    el.fullscreenModal = document.getElementById('fullscreen-modal');
    el.btnCloseModal = document.getElementById('btn-close-modal');
  }

  function clearNextTimer() {
    if (state.nextTimerId) {
      clearTimeout(state.nextTimerId);
      state.nextTimerId = null;
    }
  }

  // ===== 設定與統計同步 =====
  function syncSettingsUI() {
    const settings = state.appData.settings;

    // 字體大小
    const isLarge = settings.textSize === 'large';
    el.body.setAttribute('data-text-size', isLarge ? 'large' : 'normal');
    el.btnTextSize.classList.toggle('is-active', isLarge);
    el.btnTextSize.setAttribute('aria-pressed', String(isLarge));
    el.labelTextSize.textContent = isLarge ? '標準字' : '特大字';

    // 音效
    global.EasyMathAudio.setSoundEnabled(settings.soundEnabled);
    el.btnSound.classList.toggle('is-active', settings.soundEnabled);
    el.btnSound.setAttribute('aria-pressed', String(settings.soundEnabled));
    el.iconSound.textContent = settings.soundEnabled ? '🔔' : '🔕';
    el.labelSound.textContent = settings.soundEnabled ? '音效 開' : '音效 關';

    // 語音
    global.EasyMathAudio.setVoiceEnabled(settings.voiceEnabled);
    el.btnVoice.classList.toggle('is-active', settings.voiceEnabled);
    el.btnVoice.setAttribute('aria-pressed', String(settings.voiceEnabled));
    el.iconVoice.textContent = settings.voiceEnabled ? '🗣️' : '🔇';
    el.labelVoice.textContent = settings.voiceEnabled ? '語音 開' : '語音 關';

    // 首頁紀錄
    el.statTodayRounds.textContent = `${state.appData.stats.todayRounds} 回`;
    el.statTotalCorrect.textContent = `${state.appData.stats.totalCorrect} 題`;
  }

  // ===== 全螢幕控制 =====
  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement
    );
  }

  function syncFullscreenUI() {
    const active = isFullscreenActive();
    el.btnFullscreen.classList.toggle('is-active', active);
    el.btnFullscreen.setAttribute('aria-pressed', String(active));
    el.iconFullscreen.textContent = active ? '⤢' : '⛶';
    el.labelFullscreen.textContent = active ? '退出全螢幕' : '全螢幕';
  }

  function toggleFullscreen() {
    global.EasyMathAudio.playClick();
    const docEl = document.documentElement;

    if (isFullscreenActive()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (exitFn) {
        Promise.resolve(exitFn.call(document)).catch(function () {});
      }
      return;
    }

    const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.msRequestFullscreen;
    if (!reqFn) {
      el.fullscreenModal.classList.remove('hidden');
      return;
    }

    try {
      const result = reqFn.call(docEl);
      if (result && typeof result.catch === 'function') {
        result.catch(function () {
          el.fullscreenModal.classList.remove('hidden');
        });
      }
    } catch (err) {
      el.fullscreenModal.classList.remove('hidden');
    }
  }

  // ===== 畫面切換 =====
  function showScreen(name) {
    clearNextTimer();
    global.EasyMathAudio.stopSpeaking();
    state.currentScreen = name;

    const map = {
      home: el.screenHome,
      game: el.screenGame,
      summary: el.screenSummary
    };

    Object.keys(map).forEach(function (key) {
      const active = key === name;
      map[key].classList.toggle('is-visible', active);
      map[key].setAttribute('aria-hidden', String(!active));
    });

    const onHome = name === 'home';
    if (el.btnHub) el.btnHub.classList.toggle('hidden', !onHome);
    el.btnHome.classList.toggle('hidden', onHome);
    el.brandBadge.classList.toggle('hidden', !onHome);
    el.progressWrap.classList.toggle('hidden', name !== 'game');
  }

  // ===== 遊戲流程 =====
  function startRound(difficultyKey) {
    global.EasyMathAudio.playClick();
    state.difficulty = difficultyKey;
    state.questions = global.EasyMathQuestions.generateRound(difficultyKey);
    state.currentIndex = 0;
    state.firstTryCorrectCount = 0;
    state.hadWrongOnCurrent = false;
    state.isTransitioning = false;

    const meta = global.EasyMathQuestions.DIFFICULTY_META[difficultyKey];
    el.difficultyPill.textContent = meta.label;

    showScreen('game');
    renderCurrentQuestion();
  }

  function renderVisual(visual) {
    el.questionVisual.innerHTML = '';

    if (visual.mode === 'count-add') {
      const maxCount = Math.max(visual.countA, visual.countB);
      const itemSize = maxCount <= 4 ? '64px' : maxCount <= 6 ? '54px' : '46px';

      const trayA = createCountTray(visual.item, visual.countA, 0, `${visual.countA} ${visual.item.unit}`, itemSize, false);
      const op = document.createElement('div');
      op.className = 'visual-operator';
      op.textContent = '+';
      const trayB = createCountTray(visual.item, visual.countB, 0, `${visual.countB} ${visual.item.unit}`, itemSize, false);

      el.questionVisual.appendChild(trayA);
      el.questionVisual.appendChild(op);
      el.questionVisual.appendChild(trayB);
      return;
    }

    if (visual.mode === 'count-sub') {
      const itemSize = visual.total <= 6 ? '64px' : visual.total <= 9 ? '54px' : '46px';
      const caption = `原本 ${visual.total} ${visual.item.unit}，拿走 ${visual.removed} ${visual.item.unit}`;
      const tray = createCountTray(visual.item, visual.total, visual.removed, caption, itemSize, true);
      el.questionVisual.appendChild(tray);
      return;
    }

    if (visual.mode === 'scene-pair') {
      const row = document.createElement('div');
      row.className = 'scene-row';
      row.appendChild(createSceneCard(visual.left.item, visual.left.tag));
      const op = document.createElement('div');
      op.className = 'visual-operator';
      op.textContent = visual.operator || '+';
      row.appendChild(op);
      row.appendChild(createSceneCard(visual.right.item, visual.right.tag));
      el.questionVisual.appendChild(row);
      return;
    }

    if (visual.mode === 'scene-change') {
      const row = document.createElement('div');
      row.className = 'scene-row';

      const payCard = document.createElement('div');
      payCard.className = 'scene-pay-card';
      payCard.innerHTML = `
        <span class="scene-pay-label">付給老闆</span>
        <strong class="scene-pay-amount">${visual.pay} 元</strong>
      `;

      const op = document.createElement('div');
      op.className = 'visual-operator';
      op.textContent = '−';

      row.appendChild(payCard);
      row.appendChild(op);
      row.appendChild(createSceneCard(visual.item, `${visual.price} 元`));
      el.questionVisual.appendChild(row);
      return;
    }

    // scene-single
    const row = document.createElement('div');
    row.className = 'scene-row';
    row.appendChild(createSceneCard(visual.item, visual.tag));
    el.questionVisual.appendChild(row);
  }

  function createCountTray(item, total, removedCount, captionText, itemSize, isSingle) {
    const tray = document.createElement('div');
    tray.className = 'count-tray' + (isSingle ? ' is-single' : '');

    const grid = document.createElement('div');
    grid.className = 'count-grid';
    grid.style.setProperty('--item-size', itemSize);

    const keepCount = total - removedCount;
    for (let i = 0; i < total; i++) {
      const wrap = document.createElement('div');
      wrap.className = 'count-item-wrap' + (i >= keepCount ? ' is-removed' : '');
      const img = document.createElement('img');
      img.src = item.img;
      img.alt = item.name;
      img.draggable = false;
      wrap.appendChild(img);
      grid.appendChild(wrap);
    }

    const caption = document.createElement('div');
    caption.className = 'count-caption';
    caption.textContent = captionText;

    tray.appendChild(grid);
    tray.appendChild(caption);
    return tray;
  }

  function createSceneCard(item, tagText) {
    const card = document.createElement('div');
    card.className = 'scene-item-card';

    const img = document.createElement('img');
    img.className = 'scene-item-img';
    img.src = item.img;
    img.alt = item.name;
    img.draggable = false;

    const name = document.createElement('span');
    name.className = 'scene-item-name';
    name.textContent = item.name;

    const tag = document.createElement('span');
    tag.className = 'scene-price-tag';
    tag.textContent = tagText;

    card.appendChild(img);
    card.appendChild(name);
    card.appendChild(tag);
    return card;
  }

  function setFeedback(type, icon, text, showNextBtn) {
    el.feedbackBanner.className = 'feedback-banner is-' + type;
    el.feedbackIcon.textContent = icon;
    el.feedbackText.textContent = text;
    el.btnNextNow.classList.toggle('hidden', !showNextBtn);
  }

  function renderCurrentQuestion() {
    clearNextTimer();
    const total = state.questions.length;
    const q = state.questions[state.currentIndex];
    state.hadWrongOnCurrent = false;
    state.isTransitioning = false;

    // 進度列
    el.progressText.textContent = `第 ${state.currentIndex + 1} / ${total} 題`;
    el.progressFill.style.width = `${((state.currentIndex + 1) / total) * 100}%`;

    // 題目內容
    el.questionTypeBadge.textContent = q.badge;
    el.questionPrompt.textContent = q.promptText;
    el.questionEquation.textContent = q.equation;
    renderVisual(q.visual);

    // 隱藏提示框
    el.hintBox.classList.add('hidden');
    el.hintText.textContent = q.hintText;

    // 重置回饋列
    setFeedback('idle', '✨', '請點選一個正確答案', false);

    // 產生 4 個超大按鈕
    el.optionsGrid.innerHTML = '';
    q.options.forEach(function (val) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.dataset.value = String(val);
      btn.setAttribute('aria-label', `${val} ${q.unit}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'option-value';
      numSpan.textContent = String(val);

      const unitSpan = document.createElement('span');
      unitSpan.className = 'option-unit';
      unitSpan.textContent = q.unit;

      btn.appendChild(numSpan);
      btn.appendChild(unitSpan);

      btn.addEventListener('click', function () {
        handleAnswerClick(btn, val, q);
      });

      el.optionsGrid.appendChild(btn);
    });

    // 朗讀題目
    global.EasyMathAudio.speak(q.speechText);
  }

  function handleAnswerClick(btn, selectedValue, q) {
    if (state.isTransitioning || btn.disabled) return;

    if (selectedValue === q.answer) {
      state.isTransitioning = true;
      if (!state.hadWrongOnCurrent) {
        state.firstTryCorrectCount += 1;
      }

      // 停用所有按鈕並高亮正解
      const allBtns = el.optionsGrid.querySelectorAll('.option-btn');
      allBtns.forEach(function (b) { b.disabled = true; });
      btn.classList.add('is-correct');

      // 算式補上正確答案
      el.questionEquation.textContent = q.equation.replace('?', String(q.answer));

      const praise = PRAISE_LIST[Math.floor(Math.random() * PRAISE_LIST.length)];
      const isLast = state.currentIndex >= state.questions.length - 1;
      el.btnNextNow.textContent = isLast ? '看成績 ›' : '下一題 ›';
      setFeedback('correct', '🎉', praise, true);

      global.EasyMathAudio.playCorrect();
      global.EasyMathAudio.speak(praise, { rate: 0.94, delayMs: 360 });

      state.nextTimerId = setTimeout(function () {
        advanceToNext();
      }, 1750);
    } else {
      state.hadWrongOnCurrent = true;
      btn.disabled = true;
      btn.classList.add('is-wrong');

      const encourage = TRY_AGAIN_LIST[Math.floor(Math.random() * TRY_AGAIN_LIST.length)];
      setFeedback('wrong', '💛', encourage, false);

      global.EasyMathAudio.playWrong();
      global.EasyMathAudio.speak(encourage, { rate: 0.9, delayMs: 280 });
    }
  }

  function advanceToNext() {
    clearNextTimer();
    if (state.currentIndex < state.questions.length - 1) {
      state.currentIndex += 1;
      renderCurrentQuestion();
    } else {
      finishRound();
    }
  }

  function finishRound() {
    const total = state.questions.length;
    state.appData = global.EasyMathStorage.recordRoundCompletion(total);
    syncSettingsUI();

    el.summaryCompleted.textContent = `${total} 題`;
    el.summaryFirstTry.textContent = `${state.firstTryCorrectCount} 題`;
    el.summaryTodayTotal.textContent = `${state.appData.stats.todayRounds} 回`;

    if (state.firstTryCorrectCount === total) {
      el.summaryHeadline.textContent = '滿分全對！思緒超清晰！';
      el.summarySubtext.textContent = '每一題都一次就答對，今天的腦力小體操表現得太出色了！';
    } else if (state.firstTryCorrectCount >= 7) {
      el.summaryHeadline.textContent = '太棒了！思緒越來越靈活！';
      el.summarySubtext.textContent = '您順利完成了這回合的所有練習，每天動動腦讓精神更飽滿！';
    } else {
      el.summaryHeadline.textContent = '順利完成！持之以恆最棒！';
      el.summarySubtext.textContent = '一步一步慢慢思考就是最好的腦力運動，給自己一個大大的掌聲！';
    }

    showScreen('summary');
    global.EasyMathAudio.playComplete();
    global.EasyMathAudio.speak('太棒了！今天的腦力算數練習完成囉！', { rate: 0.9, delayMs: 420 });
  }

  // ===== 事件綁定 =====
  function bindEvents() {
    // 難度卡片
    el.modeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const diff = btn.dataset.difficulty || 'easy';
        startRound(diff);
      });
    });

    // 返回首頁
    el.btnHome.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      showScreen('home');
    });

    // 字體切換
    el.btnTextSize.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      const nextSize = state.appData.settings.textSize === 'large' ? 'normal' : 'large';
      state.appData = global.EasyMathStorage.updateSettings({ textSize: nextSize });
      syncSettingsUI();
    });

    // 音效切換
    el.btnSound.addEventListener('click', function () {
      const nextSound = !state.appData.settings.soundEnabled;
      state.appData = global.EasyMathStorage.updateSettings({ soundEnabled: nextSound });
      syncSettingsUI();
      if (nextSound) {
        global.EasyMathAudio.playToggleOn();
      }
    });

    // 語音切換
    el.btnVoice.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      const nextVoice = !state.appData.settings.voiceEnabled;
      state.appData = global.EasyMathStorage.updateSettings({ voiceEnabled: nextVoice });
      syncSettingsUI();
      if (nextVoice) {
        global.EasyMathAudio.speak('語音朗讀已開啟', { rate: 0.92 });
      }
    });

    // 全螢幕切換
    el.btnFullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

    // 單次朗讀題目（不更改右上角全域語音開關狀態）
    el.btnReplayVoice.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      const q = state.questions[state.currentIndex];
      if (!q) return;
      global.EasyMathAudio.speak(q.speechText, { force: true });
    });

    // 小提示
    el.btnHint.addEventListener('click', function () {
      global.EasyMathAudio.playHint();
      el.hintBox.classList.remove('hidden');
      const q = state.questions[state.currentIndex];
      if (q && global.EasyMathAudio.isVoiceEnabled()) {
        global.EasyMathAudio.speak('小提示：' + q.hintText, { rate: 0.85 });
      }
    });

    // 立即下一題
    el.btnNextNow.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      advanceToNext();
    });

    // 過關畫面按鈕
    el.btnPlayAgain.addEventListener('click', function () {
      startRound(state.difficulty);
    });

    el.btnChooseMode.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      showScreen('home');
    });

    // 關閉全螢幕說明視窗
    el.btnCloseModal.addEventListener('click', function () {
      global.EasyMathAudio.playClick();
      el.fullscreenModal.classList.add('hidden');
    });

    el.fullscreenModal.addEventListener('click', function (evt) {
      if (evt.target === el.fullscreenModal) {
        el.fullscreenModal.classList.add('hidden');
      }
    });

    // 停用長按／右鍵選單與圖片拖曳，避免平板誤觸下載選單
    document.addEventListener('contextmenu', function (evt) {
      evt.preventDefault();
    });

    document.addEventListener('dragstart', function (evt) {
      evt.preventDefault();
    });
  }

  function init() {
    cacheElements();
    state.appData = global.EasyMathStorage.loadState();
    syncSettingsUI();
    syncFullscreenUI();
    bindEvents();
    showScreen('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 匯出公開介面，方便未來整合成多遊戲大廳
  global.EasyMathGame = {
    startRound,
    showHome: function () { showScreen('home'); }
  };
})(window);
