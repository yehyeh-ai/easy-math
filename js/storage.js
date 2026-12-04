/**
 * 本機設定與每日練習紀錄模組
 * 語音預設關閉（voiceEnabled: false），更新版本號並平滑保留既有練習紀錄
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'easy_math_game_state_v2';
  const LEGACY_KEY = 'easy_math_game_state_v1';

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getDefaultState() {
    return {
      settings: {
        soundEnabled: true,
        voiceEnabled: false, // 預設關閉語音
        textSize: 'normal'   // 'normal' | 'large'
      },
      stats: {
        lastDate: getTodayKey(),
        todayRounds: 0,
        totalCorrect: 0,
        totalRounds: 0
      }
    };
  }

  function loadState() {
    const fallback = getDefaultState();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const merged = {
          settings: Object.assign({}, fallback.settings, parsed.settings || {}),
          stats: Object.assign({}, fallback.stats, parsed.stats || {})
        };
        const today = getTodayKey();
        if (merged.stats.lastDate !== today) {
          merged.stats.lastDate = today;
          merged.stats.todayRounds = 0;
        }
        return merged;
      }

      // 若有舊版紀錄，僅搬移累計練習統計，設定套用新版預設（語音關閉）
      const legacyRaw = global.localStorage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (legacy && legacy.stats) {
          fallback.stats = Object.assign({}, fallback.stats, legacy.stats);
          const today = getTodayKey();
          if (fallback.stats.lastDate !== today) {
            fallback.stats.lastDate = today;
            fallback.stats.todayRounds = 0;
          }
        }
        saveState(fallback);
      }

      return fallback;
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // 無痕模式或儲存受限時安全略過
    }
  }

  function updateSettings(partial) {
    const state = loadState();
    state.settings = Object.assign({}, state.settings, partial);
    saveState(state);
    return state;
  }

  function recordRoundCompletion(correctCount) {
    const state = loadState();
    const today = getTodayKey();
    if (state.stats.lastDate !== today) {
      state.stats.lastDate = today;
      state.stats.todayRounds = 0;
    }
    state.stats.todayRounds += 1;
    state.stats.totalRounds += 1;
    state.stats.totalCorrect += Number(correctCount) || 0;
    saveState(state);
    return state;
  }

  global.EasyMathStorage = {
    loadState,
    saveState,
    updateSettings,
    recordRoundCompletion
  };
})(window);
