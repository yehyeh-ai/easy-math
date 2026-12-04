/**
 * 純程式溫和木琴音效（Web Audio API）與中文語音朗讀（Web Speech API）模組
 * - 免外部音檔、離線可用
 * - 自動於首次觸控／點擊解鎖音效引擎，並確保啟動完成後穩定播放
 * - 語音預設關閉，支援單次按需朗讀（force: true）與延遲播放（delayMs）
 */
(function (global) {
  'use strict';

  let audioCtx = null;
  let masterGain = null;
  let soundEnabled = true;
  let voiceEnabled = false;
  let preferredVoice = null;
  let speechDelayTimer = null;

  function getOrCreateContext() {
    const AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.88;

      if (typeof audioCtx.createDynamicsCompressor === 'function') {
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 24;
        comp.ratio.value = 4;
        masterGain.connect(comp);
        comp.connect(audioCtx.destination);
      } else {
        masterGain.connect(audioCtx.destination);
      }
    }
    return audioCtx;
  }

  function unlockAudio() {
    const ctx = getOrCreateContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      ctx.resume().catch(function () {});
    }
  }

  // 監聽首次使用者互動以提早解鎖平板與瀏覽器音效引擎
  function setupAutoUnlock() {
    const events = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];
    const handler = function () {
      unlockAudio();
      if (audioCtx && audioCtx.state === 'running') {
        events.forEach(function (ev) {
          document.removeEventListener(ev, handler, true);
        });
      }
    };
    events.forEach(function (ev) {
      document.addEventListener(ev, handler, { capture: true, passive: true });
    });
  }

  function runWithAudio(fn) {
    if (!soundEnabled) return;
    const ctx = getOrCreateContext();
    if (!ctx) return;

    if (ctx.state !== 'running') {
      ctx.resume().then(function () {
        fn(ctx);
      }).catch(function () {});
    } else {
      fn(ctx);
    }
  }

  /**
   * 溫暖清楚的木琴／叮咚音色（基音 + 柔和泛音）
   */
  function scheduleMarimba(ctx, freq, duration, startOffset, volume) {
    const startTime = ctx.currentTime + (startOffset || 0) + 0.005;
    const vol = volume || 0.36;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    gain1.gain.setValueAtTime(0.0001, startTime);
    gain1.gain.linearRampToValueAtTime(vol, startTime + 0.01);
    gain1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(gain1);
    gain1.connect(masterGain);
    osc1.start(startTime);
    osc1.stop(startTime + duration + 0.03);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    gain2.gain.setValueAtTime(0.0001, startTime);
    gain2.gain.linearRampToValueAtTime(vol * 0.25, startTime + 0.008);
    gain2.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(duration * 0.65, 0.16));

    osc2.connect(gain2);
    gain2.connect(masterGain);
    osc2.start(startTime);
    osc2.stop(startTime + duration + 0.03);
  }

  function playClick() {
    runWithAudio(function (ctx) {
      scheduleMarimba(ctx, 587.33, 0.15, 0, 0.34); // D5
    });
  }

  function playToggleOn() {
    runWithAudio(function (ctx) {
      scheduleMarimba(ctx, 523.25, 0.18, 0, 0.36);     // C5
      scheduleMarimba(ctx, 783.99, 0.28, 0.09, 0.38);  // G5
    });
  }

  function playHint() {
    runWithAudio(function (ctx) {
      scheduleMarimba(ctx, 659.25, 0.2, 0, 0.32);      // E5
      scheduleMarimba(ctx, 880.0, 0.28, 0.09, 0.34);   // A5
    });
  }

  function playCorrect() {
    runWithAudio(function (ctx) {
      scheduleMarimba(ctx, 523.25, 0.22, 0, 0.36);     // C5
      scheduleMarimba(ctx, 659.25, 0.24, 0.09, 0.38);  // E5
      scheduleMarimba(ctx, 783.99, 0.28, 0.18, 0.40);  // G5
      scheduleMarimba(ctx, 1046.5, 0.42, 0.27, 0.38);  // C6
    });
  }

  function playWrong() {
    runWithAudio(function (ctx) {
      scheduleMarimba(ctx, 329.63, 0.18, 0, 0.30);     // E4
      scheduleMarimba(ctx, 277.18, 0.24, 0.13, 0.28);  // C#4
    });
  }

  function playComplete() {
    runWithAudio(function (ctx) {
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      notes.forEach(function (freq, idx) {
        const isLast = idx === notes.length - 1;
        scheduleMarimba(ctx, freq, isLast ? 0.6 : 0.24, idx * 0.11, isLast ? 0.42 : 0.36);
      });
    });
  }

  // ===== 中文語音朗讀 =====
  function pickChineseVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const exactTW = voices.find(function (v) {
      return /^zh[-_]TW$/i.test(v.lang);
    });
    if (exactTW) return exactTW;

    const anyTW = voices.find(function (v) {
      return /zh.*(TW|Hant)/i.test(v.lang) || /Taiwan|美佳|國語/i.test(v.name);
    });
    if (anyTW) return anyTW;

    const anyZH = voices.find(function (v) {
      return /^zh/i.test(v.lang);
    });
    return anyZH || null;
  }

  function initVoices() {
    if (!('speechSynthesis' in global)) return;
    preferredVoice = pickChineseVoice();
    if (typeof global.speechSynthesis.onvoiceschanged !== 'undefined') {
      global.speechSynthesis.onvoiceschanged = function () {
        preferredVoice = pickChineseVoice();
      };
    }
  }

  function stopSpeaking() {
    if (speechDelayTimer) {
      clearTimeout(speechDelayTimer);
      speechDelayTimer = null;
    }
    if ('speechSynthesis' in global) {
      try {
        global.speechSynthesis.cancel();
      } catch (err) {
        // ignore
      }
    }
  }

  function speak(text, options) {
    const force = Boolean(options && options.force);
    const delayMs = Number(options && options.delayMs) || 0;
    if ((!voiceEnabled && !force) || !text || !('speechSynthesis' in global)) return;

    stopSpeaking();

    const doSpeak = function () {
      if (!voiceEnabled && !force) return;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        if (!preferredVoice) {
          preferredVoice = pickChineseVoice();
        }
        if (preferredVoice) {
          utterance.voice = preferredVoice;
        }
        utterance.lang = (preferredVoice && preferredVoice.lang) || 'zh-TW';
        utterance.rate = (options && options.rate) || 0.86;
        utterance.pitch = (options && options.pitch) || 1.02;
        utterance.volume = 1;
        global.speechSynthesis.speak(utterance);
      } catch (err) {
        // ignore
      }
    };

    if (delayMs > 0) {
      speechDelayTimer = setTimeout(function () {
        speechDelayTimer = null;
        doSpeak();
      }, delayMs);
    } else {
      doSpeak();
    }
  }

  function setSoundEnabled(enabled) {
    soundEnabled = Boolean(enabled);
  }

  function setVoiceEnabled(enabled) {
    voiceEnabled = Boolean(enabled);
    if (!voiceEnabled) {
      stopSpeaking();
    }
  }

  function isSoundEnabled() {
    return soundEnabled;
  }

  function isVoiceEnabled() {
    return voiceEnabled;
  }

  setupAutoUnlock();
  initVoices();

  global.EasyMathAudio = {
    unlockAudio,
    playClick,
    playToggleOn,
    playHint,
    playCorrect,
    playWrong,
    playComplete,
    speak,
    stopSpeaking,
    setSoundEnabled,
    setVoiceEnabled,
    isSoundEnabled,
    isVoiceEnabled
  };
})(window);
