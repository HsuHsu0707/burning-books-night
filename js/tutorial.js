/* 燒書之夜｜Canva 教學引導與結局流程。進度存在 localStorage。 */
(function () {
  const KEY = "shaoshu-tutorial-v1";
  const params = new URLSearchParams(location.search);
  const SHOT = params.get("shot");

  const LINES = {
    ch1: [
      "你是一名神奇的偵探，有塊能帶你穿梭時空的懷錶，",
      "你依靠它破獲許多過去的案子",
      "這天你看到了一封求助信",
    ],
    ch2: [
      "原來如此，要我幫忙調查當年的案件詳情",
      "就讓我來還原當年的細節與事件吧",
    ],
    ch3: ["出發之前先來熟悉一下探案方法吧"],
    ch4: ["都準備好了就出發吧"],
    ch5: ["打開地圖點選前往的地點"],
    ch6: [
      "每個地點都有顯示剩餘線索數量",
      "先選擇這裡開始調查吧",
    ],
    ch7: [
      "蒐集一下線索吧四處看看",
      "那裡好像有線索，去看一下吧",
    ],
    ch8: [
      "找到的線索會收錄到紀錄簿裡",
      "點開打開紀錄簿",
    ],
    ch9: [
      "可以點選紀錄本查看線索",
      "某些線索能透露出關鍵字",
    ],
    ch10: [
      "關鍵字收錄後會出現在人物檔案頁面下方",
      "可以將線索拖入上方人物檔案",
      "右側關係圖會出現對應連線",
    ],
    ch11: ["填寫正確，對應的段落劇情會解鎖"],
    ch12: [
      "某些劇情會需要填寫對應關係",
      "蒐集物品、完成人物檔案、解鎖劇情都能增加還原度",
    ],
    ch13: ["努力蒐集線索補全劇情，讓還原度達到100%吧"],
    ch14: [
      "懷錶好像對那裡有反應",
      "按空格放置懷錶打開過去的空間",
    ],
    ch15: ["按QE鍵可以轉動懷錶視角"],
    ch16: ["穿梭回過去並轉動視角尋找相關線索吧"],
    ch17: ["看來這個區域所有線索已經調查的差不多，可以點開地圖按鈕前往其他區域調查"],
    ch18: ["如果都調查完，點選繳交按鈕完成調查"],
  };

  const ui = {
    root: document.getElementById("tutor"),
    mask: document.getElementById("tutor-mask"),
    spot: document.getElementById("tutor-spot"),
    arrow: document.getElementById("tutor-arrow"),
    skip: document.getElementById("tutor-skip"),
    dialog: document.getElementById("tutor-dialog"),
    text: document.getElementById("tutor-text"),
    envelope: document.getElementById("envelope-stage"),
    card: document.getElementById("envelope-card"),
  };

  const state = {
    active: false,
    step: "idle",
    line: 0,
    pack: null,
    lock: null,
    clueId: null,
    waiting: null,
    done: false,
  };

  function demo() { return window.__demo; }
  function game() { return demo() && demo().state; }

  function readSave() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (err) { return null; }
  }
  function writeSave(extra) {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.assign({ done: state.done, step: state.step }, extra || {})));
    } catch (err) { /* private mode */ }
  }

  function highlight(text) {
    return String(text)
      .replace(/讓還原度達到100%吧/g, '<strong class="tutor-key">讓還原度達到100%吧</strong>')
      .replace(/按空格/g, '<strong class="tutor-key">按空格</strong>')
      .replace(/空格鍵/g, '<strong class="tutor-key">空格鍵</strong>')
      .replace(/QE鍵/g, '<strong class="tutor-key">QE鍵</strong>')
      .replace(/地圖按鈕/g, '<strong class="tutor-key">地圖按鈕</strong>')
      .replace(/繳交按鈕/g, '<strong class="tutor-key">繳交按鈕</strong>');
  }

  function showRoot(on) {
    ui.root.classList.toggle("hidden", !on);
    document.body.classList.toggle("tutor-on", !!on);
  }

  function clearSpot() {
    ui.spot.classList.add("hidden");
    ui.arrow.classList.add("hidden");
    ui.mask.classList.remove("solid", "dim");
    state.lock = null;
  }

  function placeSpot(rect, pad) {
    if (!rect) { clearSpot(); return; }
    const p = pad == null ? 10 : pad;
    ui.spot.classList.remove("hidden");
    ui.spot.style.left = (rect.left - p) + "px";
    ui.spot.style.top = (rect.top - p) + "px";
    ui.spot.style.width = (rect.width + p * 2) + "px";
    ui.spot.style.height = (rect.height + p * 2) + "px";
    ui.mask.classList.add("dim");
    ui.mask.classList.remove("solid");
  }

  function rectOf(node) {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return r;
  }

  function showDialog(html) {
    ui.dialog.classList.remove("hidden");
    ui.text.innerHTML = highlight(html);
    const opening = state.pack === "ch1";
    ui.dialog.classList.toggle("no-portrait", opening);
    ui.mask.classList.add("solid");
    ui.mask.classList.toggle("clear", opening || state.pack === "ch2" || state.pack === "ch3");
  }
  function hideDialog() {
    ui.dialog.classList.add("hidden");
    ui.dialog.classList.remove("no-portrait");
    ui.mask.classList.remove("solid", "clear");
  }

  function say(pack, after) {
    state.pack = pack;
    state.line = 0;
    state.waiting = after || null;
    showRoot(true);
    clearSpot();
    showDialog(LINES[pack][0]);
  }

  function beginOpening() {
    const d = demo();
    if (d && d.showScreen) d.showScreen("opening");
    setStep("ch1");
    showRoot(true);
    say("ch1", startEnvelope);
  }

  function resetToCover() {
    state.pack = null;
    state.waiting = null;
    state.line = 0;
    hideDialog();
    clearSpot();
    ui.envelope.classList.add("hidden");
    showRoot(false);
    if (!state.done) setStep("idle");
  }

  function advanceDialog() {
    if (!state.pack) return false;
    const lines = LINES[state.pack] || [ui.text.textContent];
    if (state.line < lines.length - 1) {
      state.line += 1;
      showDialog(lines[state.line]);
      return true;
    }
    const next = state.waiting;
    state.pack = null;
    state.waiting = null;
    hideDialog();
    if (typeof next === "function") next();
    return true;
  }

  function sugarClues() {
    const d = demo();
    return d.CLUES.filter((c) => c.loc === "sugar");
  }
  function firstSugarClue() {
    const d = demo();
    const g = game();
    const list = d.CLUES.filter((c) => c.loc === "sugar" && c.era === "present" && c.keyword && !g.clues.has(c.id));
    list.sort((a, b) => Math.hypot(a.x - g.px, a.y - g.py) - Math.hypot(b.x - g.px, b.y - g.py));
    return list[0] || d.CLUES.find((c) => c.loc === "sugar" && c.keyword);
  }
  function sugarDone() {
    const g = game();
    return sugarClues().every((c) => g.clues.has(c.id));
  }

  function setStep(step) {
    state.step = step;
    writeSave();
    document.body.dataset.tutor = step;
  }

  function startEnvelope() {
    setStep("envelope");
    hideDialog();
    clearSpot();
    showRoot(true);
    ui.mask.classList.remove("solid", "dim");
    ui.envelope.classList.remove("hidden");
    ui.card.classList.remove("open");
    ui.card.style.transform = "translate(-50%, 80vh)";
    requestAnimationFrame(() => {
      ui.card.style.transition = "transform 0.9s cubic-bezier(.2,.8,.2,1)";
      ui.card.style.transform = "translate(-50%, -50%)";
    });
  }

  function openEnvelope() {
    if (state.step !== "envelope") return;
    ui.card.classList.add("open");
    setTimeout(() => {
      ui.envelope.classList.add("hidden");
      demo().showScreen("letter");
      setStep("letter");
      showRoot(true);
      ui.mask.classList.remove("solid", "dim");
    }, 420);
  }

  function afterLetter() {
    say("ch2", () => say("ch3", () => {
      demo().showScreen("help");
      setStep("help");
      showRoot(true);
      ui.mask.classList.remove("solid", "dim");
    }));
    setStep("ch2");
  }

  function afterHelp() {
    say("ch4", () => say("ch5", () => {
      demo().showScreen("map");
      setStep("map-count");
      startMapCount();
    }));
    setStep("ch4");
  }

  function startMapCount() {
    showRoot(true);
    hideDialog();
    const status = document.querySelector('#screen-map .pin-status[data-status="sugar"]')
      || document.querySelector('#screen-map .place-card[data-loc="sugar"]');
    placeSpot(rectOf(status), 12);
    state.lock = "map-count";
    showDialog(LINES.ch6[0]);
    ui.mask.classList.remove("solid");
    ui.mask.classList.add("dim");
    state.pack = "ch6-count";
    state.waiting = startMapPick;
  }

  function startMapPick() {
    setStep("map-pick");
    hideDialog();
    const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
    const pin = document.querySelector('#screen-map .pin[data-loc="sugar"]');
    placeSpot(rectOf(card) || rectOf(pin), 10);
    state.lock = "map-pick";
    showDialog(LINES.ch6[1]);
    ui.mask.classList.remove("solid");
    ui.mask.classList.add("dim");
    state.pack = "ch6-pick";
    state.waiting = () => {
      hideDialog();
      const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
      placeSpot(rectOf(card), 10);
      state.lock = "map-pick";
    };
  }

  function startSugarTalk() {
    setStep("sugar-talk");
    say("ch7", () => {
      setStep("find-clue");
      pointClue();
    });
  }

  function pointClue() {
    const clue = firstSugarClue();
    if (!clue) return;
    state.clueId = clue.id;
    showRoot(true);
    hideDialog();
    ui.mask.classList.remove("solid");
    ui.mask.classList.add("dim");
    const pos = demo().worldToScreen(clue.x, clue.y);
    ui.arrow.classList.remove("hidden");
    ui.arrow.style.left = pos.x + "px";
    ui.arrow.style.top = (pos.y - 36) + "px";
    placeSpot({ left: pos.x - 28, top: pos.y - 28, width: 56, height: 56 }, 8);
    state.lock = null;
  }

  function afterPickup() {
    setStep("after-clue");
    setTimeout(() => {
      say("ch8", () => {
        setStep("open-book");
        lockBookButton();
      });
    }, 80);
    ui.dialog.style.bottom = "auto";
    ui.dialog.style.top = "28px";
  }

  function lockBookButton() {
    showRoot(true);
    hideDialog();
    ui.dialog.style.bottom = "";
    ui.dialog.style.top = "";
    const btn = [...document.querySelectorAll("#dialog button")].find((b) => b.textContent.indexOf("翻開紀錄簿") >= 0)
      || document.getElementById("btn-book");
    placeSpot(rectOf(btn), 8);
    state.lock = "open-book";
  }

  function startBagGuide() {
    setStep("bag");
    showRoot(true);
    showDialog(LINES.ch9[0]);
    state.pack = "ch9-open";
    state.waiting = () => {
      setStep("bag-pick");
      hideDialog();
      const tile = document.querySelector('.tile[data-clue="' + state.clueId + '"]');
      placeSpot(rectOf(tile), 8);
      state.lock = "bag-pick";
    };
  }

  function afterBagPick() {
    setStep("bag-key");
    showDialog(LINES.ch9[1]);
    state.pack = "ch9-key";
    state.waiting = () => {
      hideDialog();
      const key = document.querySelector("#book .detail mark, #book .dragbox .chip, #book .detail .chip");
      placeSpot(rectOf(key), 8);
      state.lock = "bag-key";
      setStep("to-people");
      setTimeout(() => {
        const tab = document.querySelector('#book [data-tab="people"]');
        placeSpot(rectOf(tab), 8);
        state.lock = "to-people";
      }, 700);
    };
  }

  function startPeopleGuide() {
    setStep("people");
    showDialog(LINES.ch10[0]);
    state.pack = "ch10-a";
    state.waiting = () => {
      showDialog(LINES.ch10[1]);
      state.pack = "ch10-b";
      state.waiting = () => {
        hideDialog();
        guideKeywordDrop();
      };
    };
  }

  function guideKeywordDrop() {
    setStep("drop-key");
    const d = demo();
    const clue = d.CLUES.find((c) => c.id === state.clueId);
    const chip = [...document.querySelectorAll("#book .chip[data-payload]")].find((n) => n.dataset.payload === "kw:" + clue.keyword);
    const slot = document.querySelector('#book .slot[data-person="' + clue.person + '"][data-field="' + clue.field + '"]');
    const a = rectOf(chip);
    const b = rectOf(slot);
    if (a && b) {
      placeSpot({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
        height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
      }, 10);
    } else placeSpot(rectOf(chip) || rectOf(slot), 8);
    state.lock = "drop-key";
  }

  function afterKeyword() {
    setStep("rel-line");
    showDialog(LINES.ch10[2]);
    state.pack = "ch10-c";
    state.waiting = () => {
      setStep("to-soup");
      hideDialog();
      const tab = document.querySelector('#book [data-tab="soup"]');
      placeSpot(rectOf(tab), 8);
      state.lock = "to-soup";
    };
  }

  function startSoupGuide() {
    setStep("soup");
    showDialog(LINES.ch11[0]);
    state.pack = "ch11";
    state.waiting = () => {
      showDialog(LINES.ch12[0]);
      state.pack = "ch12";
      state.waiting = () => {
        hideDialog();
        guideNameDrop();
      };
    };
  }

  function guideNameDrop() {
    setStep("drop-name");
    const slot = document.querySelector("#book .name-slot");
    const pool = document.querySelector("#book .v2pool, #book .poolbar");
    if (slot) placeSpot(rectOf(slot), 10);
    else placeSpot(rectOf(pool), 10);
    state.lock = slot ? "drop-name" : null;
    if (!slot) {
      showDialog("把下方名字池的名字拖進關係空格，填對就會留在原位。");
      state.pack = "name-help";
      state.waiting = () => afterNameOrSkip();
    }
  }

  function afterNameOrSkip() {
    setStep("restore-talk");
    showDialog(LINES.ch12[1]);
    state.pack = "ch12-1";
    state.waiting = () => {
      hideDialog();
      const dial = document.querySelector("#book .donutpane, #book .v2dial, #book .bookbar");
      placeSpot(rectOf(dial), 8);
      state.lock = "restore";
      setStep("restore");
      showRoot(true);
      ui.spot.onclick = () => {
        ui.spot.onclick = null;
        showDialog(LINES.ch13[0]);
        state.pack = "ch13";
        state.waiting = () => {
          setStep("close-book");
          hideDialog();
          const close = document.getElementById("book-close");
          placeSpot(rectOf(close), 8);
          state.lock = "close-book";
        };
      };
    };
  }

  function startWatchGuide() {
    setStep("watch-talk");
    showRoot(true);
    showDialog(LINES.ch14[0]);
    state.pack = "ch14-a";
    state.waiting = () => {
      setStep("walk-watch");
      hideDialog();
      pointWatch();
    };
  }

  function pointWatch() {
    const d = demo();
    const w = d.LOCS.sugar.watches[0];
    const pos = d.worldToScreen(w.x, w.y);
    showRoot(true);
    ui.mask.classList.add("dim");
    ui.mask.classList.remove("solid");
    placeSpot({ left: pos.x - 30, top: pos.y - 30, width: 60, height: 60 }, 10);
    ui.arrow.classList.remove("hidden");
    ui.arrow.style.left = pos.x + "px";
    ui.arrow.style.top = (pos.y - 40) + "px";
    state.lock = null;
  }

  function atWatch() {
    const d = demo();
    const g = game();
    const w = d.LOCS.sugar.watches[0];
    return Math.hypot(g.px - w.x, g.py - w.y) < 70;
  }

  function askPlaceWatch() {
    setStep("place-watch");
    showDialog(LINES.ch14[1]);
    state.pack = "ch14-b";
    state.waiting = () => {
      hideDialog();
      pointWatch();
      state.lock = null;
    };
  }

  function afterWatchOpen() {
    setStep("qe");
    showDialog(LINES.ch15[0]);
    state.pack = "ch15";
    state.waiting = () => {
      showDialog(LINES.ch16[0]);
      state.pack = "ch16";
      state.waiting = () => {
        hideDialog();
        clearSpot();
        showRoot(false);
        setStep("explore");
      };
    };
  }

  function sugarClearTalk() {
    if (state.step !== "explore" && state.step !== "done") return;
    if (!sugarDone()) return;
    setStep("sugar-clear");
    showRoot(true);
    showDialog(LINES.ch17[0]);
    state.pack = "ch17";
    state.waiting = () => {
      showDialog(LINES.ch18[0]);
      state.pack = "ch18";
      state.waiting = () => finish();
    };
  }

  function finish() {
    state.done = true;
    state.active = false;
    setStep("done");
    hideDialog();
    clearSpot();
    showRoot(false);
    ui.envelope.classList.add("hidden");
    writeSave({ done: true });
    document.body.classList.remove("tutor-on");
    document.body.dataset.tutor = "done";
  }

  function skip() {
    finish();
    const g = game();
    if (!g) return;
    if (g.screen === "title" || g.screen === "opening") demo().showScreen("letter");
  }

  function blocksPlay() {
    if (!state.active || state.done) return false;
    if (state.pack || state.lock) return true;
    if (state.step === "ch1" || state.step === "envelope" || state.step === "ch2" || state.step === "ch4") return true;
    return false;
  }

  function allowed(ev) {
    if (!state.lock) return true;
    const t = ev.target;
    if (t.closest && t.closest("#tutor-skip")) return true;
    if (state.lock === "map-count") {
      return !!(t.closest && (t.closest('[data-status="sugar"]') || t.closest('.place-card[data-loc="sugar"]') || t.closest('.pin[data-loc="sugar"]') || t.closest("#tutor-dialog")));
    }
    if (state.lock === "map-pick") {
      return !!(t.closest && (t.closest('.place-card[data-loc="sugar"]') || t.closest('.pin[data-loc="sugar"]')));
    }
    if (state.lock === "open-book") {
      return !!(t.closest && (t.closest("#btn-book") || (t.closest("#dialog button") && t.textContent.indexOf("翻開紀錄簿") >= 0)));
    }
    if (state.lock === "bag-pick") return !!(t.closest && t.closest('.tile[data-clue="' + state.clueId + '"]'));
    if (state.lock === "to-people") return !!(t.closest && t.closest('#book [data-tab="people"]'));
    if (state.lock === "drop-key") return !!(t.closest && (t.closest("#book .chip") || t.closest("#book .slot")));
    if (state.lock === "to-soup") return !!(t.closest && t.closest('#book [data-tab="soup"]'));
    if (state.lock === "drop-name") return !!(t.closest && (t.closest("#book .chip") || t.closest("#book .slot")));
    if (state.lock === "close-book") return !!(t.closest && t.closest("#book-close"));
    if (state.lock === "restore") return true;
    return false;
  }

  function onPointer(ev) {
    if (!state.active || state.done) return;
    if (ev.target.closest && ev.target.closest("#tutor-skip")) return;
    if (state.pack || (ui.dialog && !ui.dialog.classList.contains("hidden") && state.step !== "map-pick")) {
      if (ev.target.closest && ev.target.closest("#tutor-dialog, #tutor-mask, #tutor")) {
        ev.preventDefault();
        ev.stopPropagation();
        advanceDialog();
      }
      return;
    }
    if (!allowed(ev)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  function guardEnter(id) {
    if (!state.active || state.done) return true;
    if (state.step === "map-pick" || state.lock === "map-pick") return id === "sugar";
    if (state.step === "map-count" || state.lock === "map-count") return false;
    return true;
  }

  function bind() {
    ui.skip.addEventListener("click", (ev) => { ev.stopPropagation(); skip(); });
    ui.dialog.addEventListener("click", (ev) => { ev.stopPropagation(); advanceDialog(); });
    ui.card.addEventListener("click", openEnvelope);
    let dragY = null;
    ui.card.addEventListener("pointerdown", (ev) => { dragY = ev.clientY; });
    ui.card.addEventListener("pointerup", (ev) => {
      if (dragY != null && Math.abs(ev.clientY - dragY) > 28) openEnvelope();
      dragY = null;
    });
    document.addEventListener("click", (ev) => {
      if (state.active && !state.done && state.step === "map-count") {
        const hit = ev.target.closest && (ev.target.closest('[data-status="sugar"]') || ev.target.closest('.place-card[data-loc="sugar"]') || ev.target.closest('.pin[data-loc="sugar"]') || ev.target.closest("#tutor-dialog"));
        if (hit) {
          ev.preventDefault();
          ev.stopPropagation();
          startMapPick();
          return;
        }
      }
      onPointer(ev);
    }, true);
    document.addEventListener("pointerdown", (ev) => {
      if (!state.active || state.done) return;
      if (state.lock && !allowed(ev) && !(ev.target.closest && ev.target.closest("#tutor-skip, #tutor-dialog"))) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
    document.getElementById("btn-letter").addEventListener("click", (ev) => {
      if (!state.active || state.done) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      beginOpening();
    }, true);
    document.getElementById("btn-back-title").addEventListener("click", () => {
      if (!state.active || state.done) return;
      resetToCover();
    }, true);
    document.getElementById("btn-to-help").addEventListener("click", (ev) => {
      if (!state.active || state.done || state.step !== "letter") return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      afterLetter();
    }, true);
    document.getElementById("btn-map").addEventListener("click", (ev) => {
      if (!state.active || state.done || state.step !== "help") return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      afterHelp();
    }, true);
    window.addEventListener("keydown", (ev) => {
      if (!state.active || state.done) return;
      const g = game();
      if (ev.code === "Enter" && g && g.screen === "title" && !state.pack) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        beginOpening();
        return;
      }
      if (state.pack && (ev.code === "Enter" || ev.code === "Space")) {
        ev.preventDefault();
        advanceDialog();
        return;
      }
      if ((state.step === "qe" || state.step === "explore") && (ev.code === "KeyQ" || ev.code === "KeyE") && state.pack === "ch15") {
        advanceDialog();
      }
    }, true);
  }

  function tick() {
    if (!state.active || state.done) return;
    const g = game();
    if (!g) return;
    if (state.step === "find-clue") pointClue();
    if (state.step === "walk-watch") {
      pointWatch();
      if (atWatch()) askPlaceWatch();
    }
    if (state.step === "explore" || state.step === "qe") sugarClearTalk();
    requestAnimationFrame(tick);
  }

  window.BBNTutorial = {
    blocksPlay: blocksPlay,
    boot: function () {
      if (SHOT) { state.done = true; return; }
      const saved = readSave();
      if (saved && saved.done) {
        state.done = true;
        document.body.dataset.tutor = "done";
        return;
      }
      state.active = true;
      setStep("idle");
      bind();
      requestAnimationFrame(tick);
    },
    onScreen: function (name) {
      if (!state.active || state.done) return;
      if (name === "title") resetToCover();
      if (name === "letter" && state.step === "envelope") return;
    },
    allowLoc: guardEnter,
    onEnter: function (id) {
      if (!state.active || state.done) return;
      if (id === "sugar" && (state.step === "map-pick" || state.step === "ch5" || state.step === "map-count")) {
        startSugarTalk();
      }
    },
    onClue: function (clue, first) {
      if (!state.active || state.done) return;
      if (first && state.step === "find-clue") {
        state.clueId = clue.id;
        afterPickup();
      }
      if (state.step === "explore") sugarClearTalk();
    },
    onBook: function (open, tab) {
      if (!state.active || state.done) return;
      if (open && state.step === "open-book") startBagGuide();
      if (!open && state.step === "close-book") startWatchGuide();
    },
    onBag: function (id) {
      if (!state.active || state.done) return;
      if (state.step === "bag-pick" && id === state.clueId) afterBagPick();
    },
    onTab: function (tab) {
      if (!state.active || state.done) return;
      if (tab === "people" && (state.step === "to-people" || state.step === "bag-key")) startPeopleGuide();
      if (tab === "soup" && state.step === "to-soup") startSoupGuide();
    },
    onKeyword: function () {
      if (!state.active || state.done) return;
      if (state.step === "drop-key") afterKeyword();
    },
    onName: function () {
      if (!state.active || state.done) return;
      if (state.step === "drop-name") afterNameOrSkip();
    },
    onWatch: function () {
      if (!state.active || state.done) return;
      if (state.step === "place-watch" || state.step === "walk-watch") afterWatchOpen();
    },
    skip: skip,
    state: state,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => window.BBNTutorial.boot());
  else window.BBNTutorial.boot();
})();
