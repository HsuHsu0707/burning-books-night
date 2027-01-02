/* 燒書之夜｜Canva 教學引導與結局流程。進度存在 localStorage。 */
(function () {
  const KEY = "shaoshu-tutorial-v1";
  const params = new URLSearchParams(location.search);
  const SHOT = params.get("shot");
  const TUTOR_CLUE = "T18";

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
    ch7: ["這裡好像值得調查"],
    ch7b: ["那裡好像有線索，去看一下吧"],
    ch8: [
      "找到的線索會收錄到紀錄簿裡",
      "打開紀錄簿",
    ],
    ch9: [
      "可以點選紀錄本查看線索",
      "某些線索能透露出關鍵字",
    ],
    ch10: [
      "關鍵字收錄後會出現在人物檔案頁面下方",
      "可以將線索拖入上方人物檔案",
    ],
    ch11: ["填寫正確，對應的段落劇情會解鎖"],
    ch12: ["某些劇情會需要填寫對應關係"],
    ch12b: ["蒐集物品、完成人物檔案、解鎖劇情都能增加還原度"],
    ch12c: ["右側關係圖會出現對應連線"],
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
    spotB: document.getElementById("tutor-spot-b"),
    spotPlayer: document.getElementById("tutor-spot-player"),
    arrow: document.getElementById("tutor-arrow"),
    arrowB: document.getElementById("tutor-arrow-b"),
    drag: document.getElementById("tutor-drag"),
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
    soft: false,
  };

  function demo() { return window.__demo; }
  function game() { return demo() && demo().state; }
  function syncHide() { if (window.BBNSyncDialogHide) window.BBNSyncDialogHide(); }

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

  function hideBox(node) {
    if (node) node.classList.add("hidden");
  }

  function clearSpot() {
    hideBox(ui.spot);
    hideBox(ui.spotB);
    hideBox(ui.spotPlayer);
    hideBox(ui.arrow);
    hideBox(ui.arrowB);
    hideBox(ui.drag);
    ui.root.classList.remove("spot-cut");
    ui.mask.classList.remove("solid", "dim", "qe-clear");
    state.lock = null;
  }

  function overlaySpace() {
    const root = ui.root;
    const fallbackW = window.innerWidth || 1;
    const fallbackH = window.innerHeight || 1;
    if (!root) return { left: 0, top: 0, scaleX: 1, scaleY: 1, width: fallbackW, height: fallbackH };
    const rootRect = root.getBoundingClientRect();
    const layoutW = root.clientWidth || root.offsetWidth || fallbackW;
    const layoutH = root.clientHeight || root.offsetHeight || fallbackH;
    const scaleX = rootRect.width > 1 && layoutW > 1 ? rootRect.width / layoutW : 1;
    const scaleY = rootRect.height > 1 && layoutH > 1 ? rootRect.height / layoutH : 1;
    return {
      left: rootRect.width > 1 ? rootRect.left : 0,
      top: rootRect.height > 1 ? rootRect.top : 0,
      scaleX: scaleX || 1,
      scaleY: scaleY || 1,
      width: layoutW,
      height: layoutH,
    };
  }

  function toLocalBox(box) {
    if (!box) return null;
    const space = overlaySpace();
    const left = box.left != null ? box.left : box.x;
    const top = box.top != null ? box.top : box.y;
    return {
      left: (left - space.left) / space.scaleX,
      top: (top - space.top) / space.scaleY,
      width: box.width / space.scaleX,
      height: box.height / space.scaleY,
    };
  }

  function toLocalPoint(x, y) {
    const space = overlaySpace();
    return {
      x: (x - space.left) / space.scaleX,
      y: (y - space.top) / space.scaleY,
    };
  }

  function clampBookSpot(box) {
    const book = document.getElementById("book");
    if (!book || book.classList.contains("hidden") || !document.body.classList.contains("book-open")) return box;
    const br = book.getBoundingClientRect();
    let left = Math.max(box.left, br.left + 4);
    let top = Math.max(box.top, br.top + 4);
    let right = Math.min(box.left + box.width, br.right - 4);
    let bottom = Math.min(box.top + box.height, br.bottom - 4);
    const submit = document.getElementById("btn-submit");
    if (submit) {
      const sr = submit.getBoundingClientRect();
      const overlapsX = right > sr.left && left < sr.right;
      if (overlapsX && bottom > sr.top - 8) bottom = Math.min(bottom, sr.top - 8);
    }
    return {
      left: left,
      top: top,
      width: Math.max(2, right - left),
      height: Math.max(2, bottom - top),
    };
  }

  function boxStyle(node, rect, pad) {
    if (!node || !rect) { hideBox(node); return; }
    const p = pad == null ? 10 : pad;
    const padded = clampBookSpot({
      left: (rect.left != null ? rect.left : rect.x) - p,
      top: (rect.top != null ? rect.top : rect.y) - p,
      width: rect.width + p * 2,
      height: rect.height + p * 2,
    });
    const box = toLocalBox(padded);
    node.classList.remove("hidden");
    node.style.left = box.left + "px";
    node.style.top = box.top + "px";
    node.style.width = box.width + "px";
    node.style.height = box.height + "px";
  }

  function rectsOverlap(a, b) {
    if (!a || !b) return false;
    return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
  }

  function placeSpot(rect, pad) {
    if (!state.active || state.done) { clearSpot(); return; }
    if (!rect) { hideBox(ui.spot); ui.root.classList.remove("spot-cut"); hideBox(ui.arrow); return; }
    boxStyle(ui.spot, rect, pad);
    ui.root.classList.add("spot-cut");
    ui.mask.classList.remove("solid", "dim");
    syncFrameArrows();
  }

  function placeSpotB(rect, pad) {
    if (!state.active || state.done) return;
    boxStyle(ui.spotB, rect, pad);
    syncFrameArrows();
  }

  function placePlayer(rect, pad) {
    const target = ui.spot && !ui.spot.classList.contains("hidden")
      ? { left: parseFloat(ui.spot.style.left) || 0, top: parseFloat(ui.spot.style.top) || 0, width: parseFloat(ui.spot.style.width) || 0, height: parseFloat(ui.spot.style.height) || 0 }
      : null;
    if (rectsOverlap(toLocalBox(rect), target)) {
      hideBox(ui.spotPlayer);
      return;
    }
    boxStyle(ui.spotPlayer, rect, pad == null ? 16 : pad);
  }

  function rectOf(node) {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return r;
  }

  function unionRect(a, b) {
    if (!a) return b;
    if (!b) return a;
    const left = Math.min(a.left, b.left);
    const top = Math.min(a.top, b.top);
    const right = Math.max(a.right, b.right);
    const bottom = Math.max(a.bottom, b.bottom);
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function showDragArrow(fromRect, toRect) {
    if (!fromRect || !toRect || !ui.drag) { hideBox(ui.drag); return; }
    const space = overlaySpace();
    let x1 = fromRect.left + fromRect.width / 2;
    let y1 = fromRect.top + fromRect.height / 2;
    let x2 = toRect.left + toRect.width / 2;
    let y2 = toRect.top + toRect.height / 2;
    const book = document.getElementById("book");
    if (book && document.body.classList.contains("book-open") && !book.classList.contains("hidden")) {
      const br = book.getBoundingClientRect();
      const pad = 10;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      x1 = clamp(x1, br.left + pad, br.right - pad);
      y1 = clamp(y1, br.top + pad, br.bottom - pad);
      x2 = clamp(x2, br.left + pad, br.right - pad);
      y2 = clamp(y2, br.top + pad, br.bottom - pad);
      const localBook = toLocalBox({ left: br.left, top: br.top, width: br.width, height: br.height });
      const right = Math.max(0, space.width - (localBook.left + localBook.width));
      const bottom = Math.max(0, space.height - (localBook.top + localBook.height));
      ui.drag.style.clipPath = "inset(" + Math.max(0, localBook.top) + "px " + right + "px " + bottom + "px " + Math.max(0, localBook.left) + "px)";
    } else {
      ui.drag.style.clipPath = "";
    }
    const start = toLocalPoint(x1, y1);
    const end = toLocalPoint(x2, y2);
    x1 = start.x;
    y1 = start.y;
    x2 = end.x;
    y2 = end.y;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const hx = x2 - ux * 16;
    const hy = y2 - uy * 16;
    const px = -uy;
    const py = ux;
    ui.drag.classList.remove("hidden");
    ui.drag.setAttribute("viewBox", "0 0 " + space.width + " " + space.height);
    ui.drag.innerHTML =
      '<path class="tutor-drag-line" d="M' + x1 + " " + y1 + " L" + hx + " " + hy + '"/>' +
      '<polygon class="tutor-drag-head" points="' +
      x2 + "," + y2 + " " +
      (hx + px * 8) + "," + (hy + py * 8) + " " +
      (hx - px * 8) + "," + (hy - py * 8) + '"/>';
  }

  function placeArrow(x, y) {
    const point = toLocalPoint(x, y);
    placeArrowOn(ui.arrow, point.x, point.y);
  }

  function placeArrowOn(node, x, y) {
    if (!node) return;
    const space = overlaySpace();
    node.classList.remove("hidden");
    node.style.left = Math.max(16, Math.min(x, space.width - 16)) + "px";
    node.style.top = Math.max(28, Math.min(y, space.height - 28)) + "px";
  }

  function spotBox(node) {
    if (!node || node.classList.contains("hidden")) return null;
    const left = parseFloat(node.style.left);
    const top = parseFloat(node.style.top);
    const width = parseFloat(node.style.width);
    const height = parseFloat(node.style.height);
    if (![left, top, width, height].every(isFinite) || width < 2 || height < 2) return null;
    return { left: left, top: top, width: width, height: height };
  }

  function syncFrameArrows() {
    if (!state.active || state.done) {
      hideBox(ui.arrow);
      hideBox(ui.arrowB);
      return;
    }
    const a = spotBox(ui.spot);
    const b = spotBox(ui.spotB);
    if (a) placeArrowOn(ui.arrow, a.left + a.width / 2, a.top - 4);
    else hideBox(ui.arrow);
    if (b) placeArrowOn(ui.arrowB, b.left + b.width / 2, b.top - 4);
    else hideBox(ui.arrowB);
  }

  function portraitPack(pack) {
    return pack === "ch2" || pack === "ch3" || pack === "ch4" || pack === "ch5"
      || pack === "ch7" || pack === "ch7-1"
      || pack === "ch14-a" || pack === "ch14-b"
      || pack === "ch16" || pack === "ch17" || pack === "ch18";
  }

  function showDialog(html, soft) {
    ui.dialog.classList.remove("hidden");
    ui.text.innerHTML = highlight(html);
    const opening = state.pack === "ch1";
    ui.dialog.classList.toggle("no-portrait", !portraitPack(state.pack));
    state.soft = !!soft;
    const qeStep = state.pack === "ch15" || state.step === "qe";
    ui.mask.classList.toggle("qe-clear", qeStep);
    if (soft || qeStep) {
      ui.mask.classList.remove("solid");
    } else {
      ui.mask.classList.add("solid");
      ui.mask.classList.toggle("clear", opening);
      ui.mask.classList.toggle("letter-dim", state.pack === "ch2" || state.pack === "ch3");
    }
    syncHide();
  }
  function hideDialog() {
    ui.dialog.classList.add("hidden");
    ui.dialog.classList.remove("no-portrait");
    ui.mask.classList.remove("solid", "clear", "letter-dim", "qe-clear");
    state.soft = false;
    syncHide();
  }

  function say(pack, after, soft) {
    state.pack = pack;
    state.line = 0;
    state.waiting = after || null;
    showRoot(true);
    if (!soft) clearSpot();
    showDialog(LINES[pack][0], soft);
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
      showDialog(lines[state.line], state.soft);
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
  function tutorialClue() {
    const d = demo();
    return d.CLUES.find((c) => c.id === TUTOR_CLUE) || d.CLUES.find((c) => c.loc === "sugar" && c.era === "present" && c.keyword);
  }
  function firstSugarClue() {
    const g = game();
    const pinned = tutorialClue();
    if (pinned && g && !g.clues.has(pinned.id)) return pinned;
    const d = demo();
    const list = d.CLUES.filter((c) => c.loc === "sugar" && c.era === "present" && c.keyword && !g.clues.has(c.id));
    list.sort((a, b) => Math.hypot(a.x - g.px, a.y - g.py) - Math.hypot(b.x - g.px, b.y - g.py));
    return list[0] || pinned;
  }
  function sugarDone() {
    const g = game();
    return sugarClues().every((c) => g.clues.has(c.id));
  }
  function clueEntity(id) {
    const d = demo();
    return d.ENTITIES.find((e) => e.clueId === id) || d.CLUES.find((c) => c.id === id);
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
    const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
    const status = document.querySelector('#screen-map .pin-status[data-status="sugar"]');
    placeSpot(rectOf(card) || rectOf(status), 10);
    state.lock = "map-count";
    state.pack = "ch6-count";
    showDialog(LINES.ch6[0], true);
    state.waiting = startMapPick;
  }

  function startMapPick() {
    setStep("map-pick");
    hideDialog();
    const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
    const pin = document.querySelector('#screen-map .pin[data-loc="sugar"]');
    placeSpot(rectOf(card) || rectOf(pin), 10);
    if (pin) placeSpotB(rectOf(pin), 8);
    state.lock = "map-pick";
    state.pack = "ch6-pick";
    showDialog(LINES.ch6[1], true);
    state.waiting = () => {
      hideDialog();
      const nextCard = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
      placeSpot(rectOf(nextCard), 10);
      state.lock = "map-pick";
    };
  }

  function startSugarTalk() {
    setStep("sugar-talk");
    say("ch7", startFindClue);
  }

  function startFindClue() {
    setStep("find-clue");
    showRoot(true);
    pointClue();
    state.pack = "ch7-1";
    showDialog(LINES.ch7b[0], true);
    state.waiting = () => {
      hideDialog();
      pointClue();
    };
  }

  function clueScreenRect(ent) {
    const d = demo();
    if (!d || !d.worldToScreen || !ent) return null;
    const pos = d.worldToScreen(ent.x, ent.y);
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return null;
    const scale = pos.scale || 1;
    const w = Math.max(36, (ent._mw || 48) * scale);
    const h = Math.max(36, (ent._mh || 48) * scale);
    return { left: pos.x - w / 2, top: pos.y - h / 2, width: w, height: h, x: pos.x, y: pos.y, scale: scale };
  }

  function clueOnScreen(rect) {
    if (!rect) return false;
    return rect.left < window.innerWidth && rect.top < window.innerHeight
      && rect.left + rect.width > 0 && rect.top + rect.height > 0;
  }

  function tutorTalking() {
    const dlg = document.getElementById("tutor-dialog");
    const gameDlg = document.getElementById("dialog");
    return !!((dlg && !dlg.classList.contains("hidden")) || (gameDlg && !gameDlg.classList.contains("hidden")));
  }

  function playerGuideRect() {
    const d = demo();
    const g = game();
    if (!d || !g || !d.worldToScreen) return null;
    const player = d.worldToScreen(g.px, g.py);
    if (!player || !isFinite(player.x) || !isFinite(player.y)) return null;
    const cs = d.charScale || 1.5;
    const scale = player.scale || 1;
    const height = 68 * cs * scale;
    const width = 40 * cs * scale;
    return {
      left: player.x - width / 2,
      top: player.y - height + 12 * cs * scale,
      width: width,
      height: height,
      x: player.x,
      y: player.y,
      scale: scale,
    };
  }

  function pointClue() {
    const d = demo();
    const g = game();
    if (!d || !g || !d.worldToScreen) return;
    if (tutorTalking()) { clearSpot(); return; }
    const clue = firstSugarClue();
    if (!clue) return;
    state.clueId = clue.id;
    const ent = clueEntity(clue.id) || clue;
    const rect = clueScreenRect(ent);
    if (!rect) return;
    showRoot(true);
    ui.mask.classList.remove("solid");
    const player = playerGuideRect();
    if (clueOnScreen(rect)) {
      placeSpot({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, 8);
    } else {
      hideBox(ui.spot);
      ui.root.classList.remove("spot-cut");
      hideBox(ui.arrow);
    }
    if (player) {
      placePlayer(player, 8);
      showDragArrow(
        { left: player.x - 8, top: player.y - 8, width: 16, height: 16 },
        { left: rect.x - 8, top: rect.y - 8, width: 16, height: 16 }
      );
    }
    state.lock = null;
  }

  function refreshBookSpot() {
    if (state.step !== "bag" && state.step !== "bag-pick") return;
    const g = game();
    if (!g || !g.book) return;
    const tile = bagTile();
    const rect = rectOf(tile);
    if (!rect) return;
    placeSpot(rect, 8);
  }

  function scheduleBookSpot() {
    const tile = bagTile();
    if (tile && tile.scrollIntoView) tile.scrollIntoView({ block: "nearest", inline: "nearest" });
    refreshBookSpot();
    requestAnimationFrame(function () {
      refreshBookSpot();
      requestAnimationFrame(refreshBookSpot);
    });
  }

  function resyncGuide() {
    if (!state.active || state.done) return;
    const g = game();
    const step = state.step;
    if (step === "find-clue") {
      if (!g || g.book || g.screen === "map" || g.dialog || tutorTalking()) { clearSpot(); return; }
      pointClue();
      return;
    }
    if (step === "walk-watch" || step === "place-watch") {
      if (!g || g.book || g.screen === "map" || g.dialog || tutorTalking()) { clearSpot(); return; }
      pointWatch();
      return;
    }
    if ((step === "bag" || step === "bag-pick") && g && g.book) {
      refreshBookSpot();
      return;
    }
    if (step === "map-count") {
      const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
      const status = document.querySelector('#screen-map .pin-status[data-status="sugar"]');
      placeSpot(rectOf(card) || rectOf(status), 10);
      return;
    }
    if (step === "map-pick") {
      const card = document.querySelector('#screen-map .place-card[data-loc="sugar"]');
      const pin = document.querySelector('#screen-map .pin[data-loc="sugar"]');
      placeSpot(rectOf(card) || rectOf(pin), 10);
      if (pin) placeSpotB(rectOf(pin), 8);
      return;
    }
    if (step === "open-book") {
      placeSpot(rectOf(visibleOpenBookBtn()), 8);
      return;
    }
    if (step === "bag-key") {
      placeSpot(rectOf(keywordNode()), 8);
      return;
    }
    if (step === "to-people") {
      placeSpot(rectOf(document.querySelector('#book [data-tab="people"]')), 8);
      return;
    }
    if (step === "people" || step === "drop-key") {
      guideKeywordDrop();
      return;
    }
    if (step === "to-soup") {
      placeSpot(rectOf(document.querySelector('#book [data-tab="soup"]')), 8);
      return;
    }
    if (step === "drop-name") {
      guideNameDrop();
      return;
    }
    if (step === "rel-line") {
      guideRelLine();
      return;
    }
    if (step === "restore" || step === "restore-talk") {
      const dial = document.querySelector("#book .donutpane, #book .v2dial, #book .bookbar");
      placeSpot(rectOf(dial), 8);
      return;
    }
    if (step === "close-book") {
      placeSpot(rectOf(document.getElementById("book-close")), 8);
    }
  }

  function scheduleResync() {
    resyncGuide();
    requestAnimationFrame(function () {
      resyncGuide();
      requestAnimationFrame(resyncGuide);
    });
  }

  function clearWorldGuide() {
    hideBox(ui.spotPlayer);
    hideBox(ui.arrow);
    hideBox(ui.arrowB);
    hideBox(ui.drag);
  }

  // 找到教學線索時，線索框保持清楚；對話結束前鎖住其他按鈕，且只留「翻開紀錄簿」
  function clueDlg() { return document.getElementById("dialog"); }
  function hideClueClose() {
    const d = clueDlg();
    if (!d) return;
    d.querySelectorAll("#dlg-buttons button").forEach((b) => {
      if (b.textContent.indexOf("關閉") >= 0) b.hidden = true;
    });
  }
  function setCluePending(on) {
    const d = clueDlg();
    if (d) d.classList.toggle("clue-pending", !!on);
    document.body.classList.toggle("clue-pending", !!on);
    if (on) hideClueClose();
  }

  function afterPickup() {
    setStep("after-clue");

    clearWorldGuide();
    hideBox(ui.spot);
    ui.root.classList.remove("spot-cut");
    setCluePending(true);
    setTimeout(() => {
      say("ch8", () => {
        setStep("open-book");
        setCluePending(false);
        hideClueClose();
        lockBookButton();
      }, true);
    }, 80);
  }

  function visibleOpenBookBtn() {
    const dialog = document.getElementById("dialog");
    if (dialog && !dialog.classList.contains("hidden")) {
      const btn = [...dialog.querySelectorAll("button")].find((b) => b.textContent.indexOf("翻開紀錄簿") >= 0);
      if (rectOf(btn)) return btn;
    }
    return document.getElementById("btn-book");
  }

  function lockBookButton() {
    const g = game();
    if (g && g.book) {
      startBagGuide();
      return;
    }
    showRoot(true);
    hideDialog();
    placeSpot(rectOf(visibleOpenBookBtn()), 8);
    state.lock = "open-book";
  }

  function bagTile() {
    return document.querySelector('.tile[data-clue="' + state.clueId + '"]');
  }

  function startBagGuide() {
    setStep("bag");
    showRoot(true);
    state.lock = "bag-pick";
    state.pack = "ch9-open";
    showDialog(LINES.ch9[0], true);
    scheduleBookSpot();
    state.waiting = () => {
      setStep("bag-pick");
      hideDialog();
      scheduleBookSpot();
      state.lock = "bag-pick";
    };
  }

  function keywordNode() {
    return document.querySelector("#book .detail mark, #book .dragbox .chip, #book .detail .chip");
  }

  function afterBagPick() {
    setStep("bag-key");
    showRoot(true);
    placeSpot(rectOf(keywordNode()), 8);
    state.lock = "bag-key";
    state.pack = "ch9-key";
    showDialog(LINES.ch9[1], true);
    state.waiting = () => {
      hideDialog();
      setStep("to-people");
      const tab = document.querySelector('#book [data-tab="people"]');
      placeSpot(rectOf(tab), 8);
      state.lock = "to-people";
    };
  }

  function keywordTargets() {
    const d = demo();
    const clue = d.CLUES.find((c) => c.id === state.clueId) || tutorialClue();
    const chip = [...document.querySelectorAll("#book .chip[data-payload]")].find((n) => n.dataset.payload === "kw:" + clue.id || n.dataset.payload === "kw:" + clue.keyword);
    const slot = document.querySelector('#book .slot[data-person="' + clue.person + '"][data-field="' + clue.field + '"]');
    const card = [...document.querySelectorAll("#book .pcard")].find((n) => {
      const title = n.querySelector("h3");
      return title && title.textContent.trim() === clue.person;
    });
    const pool = document.querySelector("#book .v2pool, #book .poolbar");
    return { clue, chip, slot, card, pool };
  }

  function startPeopleGuide() {
    setStep("people");
    showRoot(true);
    guideKeywordDrop();
    const started = keywordTargets();
    if (started.card) started.card.scrollIntoView({ block: "nearest", inline: "nearest" });
    guideKeywordDrop();
    state.pack = "ch10-a";
    showDialog(LINES.ch10[0], true);
    state.waiting = () => {
      guideKeywordDrop();
      state.pack = "ch10-b";
      showDialog(LINES.ch10[1], true);
      state.waiting = () => {
        hideDialog();
        guideKeywordDrop();
      };
    };
  }

  function guideKeywordDrop() {
    if (state.step !== "people" && state.step !== "drop-key") setStep("drop-key");
    else if (state.step === "people") setStep("drop-key");
    const t = keywordTargets();
    const poolRect = rectOf(t.pool) || rectOf(t.chip);
    const cardRect = rectOf(t.card) || rectOf(t.slot);
    placeSpot(poolRect, 10);
    placeSpotB(cardRect, 8);
    showDragArrow(rectOf(t.chip) || poolRect, rectOf(t.slot) || cardRect);
    state.lock = "drop-key";
  }

  function afterKeyword() {
    setStep("to-soup");
    hideDialog();
    hideBox(ui.drag);
    hideBox(ui.spotB);
    const tab = document.querySelector('#book [data-tab="soup"]');
    placeSpot(rectOf(tab), 8);
    state.lock = "to-soup";
  }

  function showAllStory() {
    const all = document.querySelector('#book [data-who="全部"]');
    if (all && !all.classList.contains("on")) all.click();
  }

  function startSoupGuide() {
    setStep("soup");
    showAllStory();
    state.pack = "ch11";
    showDialog(LINES.ch11[0]);
    state.waiting = () => {
      showAllStory();
      startNameGuide();
    };
  }

  function scrollStoryToRel() {
    const slot = document.querySelector('#book .name-slot[data-rel="殺了"]') || document.querySelector("#book .name-slot");
    const story = document.querySelector("#book .story");
    if (!slot || !story) return;
    const sr = story.getBoundingClientRect();
    const r = slot.getBoundingClientRect();
    story.scrollTop += (r.top + r.height / 2) - (sr.top + sr.height / 2);
  }

  function startNameGuide() {
    setStep("drop-name");
    showRoot(true);
    showAllStory();
    scrollStoryToRel();
    guideNameDrop();
    requestAnimationFrame(() => {
      scrollStoryToRel();
      guideNameDrop();
    });
    state.pack = "ch12";
    showDialog(LINES.ch12[0], true);
    state.waiting = () => {
      hideDialog();
      guideNameDrop();
    };
  }

  function nameTargets() {
    const slots = [...document.querySelectorAll("#book .name-slot")].filter((n) => !n.classList.contains("stayed") && !n.textContent.trim());
    const slot = slots[0] || document.querySelector("#book .name-slot");
    const pool = document.querySelector("#book .sheet.soup .v2pool, #book .sheet.soup .poolbar, #book .v2pool, #book .poolbar");
    const rel = slot && slot.dataset.rel;
    const gap = slot ? Number(slot.dataset.gap) : 0;
    const d = demo();
    const relDef = d.RELS.find((r) => r.id === rel);
    const expect = relDef ? relDef.gaps[gap] : null;
    const chip = expect
      ? [...document.querySelectorAll("#book .chip.namechip")].find((n) => n.textContent === expect)
      : document.querySelector("#book .chip.namechip");
    return { slot, pool, chip, slots };
  }

  function guideNameDrop() {
    if (state.step !== "drop-name") setStep("drop-name");
    showAllStory();
    scrollStoryToRel();
    const t = nameTargets();
    const poolRect = rectOf(t.pool);
    const slotRect = rectOf(t.slot);
    placeSpot(poolRect || slotRect, 10);
    placeSpotB(slotRect, 8);
    showDragArrow(rectOf(t.chip) || poolRect, slotRect);
    state.lock = t.slot ? "drop-name" : null;
  }

  function relFilled() {
    const d = demo();
    const g = game();
    const clue = d.CLUES.find((c) => c.id === state.clueId) || tutorialClue();
    const rel = d.RELS.find((r) => r.after === clue.id || (r.alsoAfter || []).indexOf(clue.id) >= 0);
    if (!rel) return !!document.querySelector("#book .name-slot.stayed");
    const gaps = g.rels[rel.id];
    return !!gaps && gaps.every((name, i) => name === rel.gaps[i]);
  }

  function afterNamesFilled() {
    setStep("restore-talk");
    hideBox(ui.drag);
    hideBox(ui.spotB);
    const dial = document.querySelector("#book .donutpane, #book .v2dial, #book .bookbar");
    placeSpot(rectOf(dial), 8);
    state.pack = "ch12-1";
    showDialog(LINES.ch12b[0], true);
    state.lock = "restore";
    state.waiting = () => {
      hideDialog();
      showRelLineTalk();
    };
  }

  function guideRelLine() {
    const tab = document.querySelector('#book [data-tab="people"]');
    if (tab && !tab.classList.contains("active")) tab.click();
    const web = document.querySelector("#book .web, #book .relmap");
    placeSpot(rectOf(web), 8);
  }

  function showRelLineTalk() {
    setStep("rel-line");
    showRoot(true);
    state.pack = "ch12-2";
    showDialog(LINES.ch12c[0], true);
    state.lock = "restore";
    guideRelLine();
    requestAnimationFrame(guideRelLine);
    state.waiting = () => {
      hideDialog();
      startCloseTalk();
    };
  }

  function startCloseTalk() {
    setStep("restore-talk");
    showRoot(true);
    const dial = document.querySelector("#book .donutpane, #book .v2dial, #book .bookbar");
    placeSpot(rectOf(dial), 8);
    state.pack = "ch13";
    showDialog(LINES.ch13[0], true);
    state.lock = "restore";
    state.waiting = () => {
      setStep("close-book");
      hideDialog();
      const close = document.getElementById("book-close");
      placeSpot(rectOf(close), 8);
      state.lock = "close-book";
    };
  }

  function startWatchGuide() {
    setStep("watch-talk");
    showRoot(true);
    state.pack = "ch14-a";
    showDialog(LINES.ch14[0]);
    state.waiting = () => {
      setStep("walk-watch");
      hideDialog();
      pointWatch();
    };
  }

  function pointWatch() {
    const d = demo();
    if (!d || !d.worldToScreen) return;
    if (tutorTalking()) { clearSpot(); return; }
    const w = d.LOCS.sugar.watches[0];
    const pos = d.worldToScreen(w.x, w.y);
    const player = playerGuideRect();
    const scale = (pos && pos.scale) || 1;
    const radius = 52 * scale;
    showRoot(true);
    ui.mask.classList.remove("solid");
    placeSpot({ left: pos.x - radius, top: pos.y - radius, width: radius * 2, height: radius * 2 }, 10);
    if (player) placePlayer(player, 8);
    if (player) {
      showDragArrow(
        { left: player.x - 8, top: player.y - 8, width: 16, height: 16 },
        { left: pos.x - 8, top: pos.y - 8, width: 16, height: 16 }
      );
    }
    state.lock = null;
  }

  function atWatch() {
    const d = demo();
    const g = game();
    const w = d.LOCS.sugar.watches[0];
    return Math.hypot(g.px - w.x, g.py - w.y) <= 110;
  }

  function askPlaceWatch() {
    setStep("place-watch");
    state.pack = "ch14-b";
    showDialog(LINES.ch14[1]);
    state.waiting = () => {
      hideDialog();
      pointWatch();
      state.lock = null;
    };
  }

  function afterWatchOpen() {
    setStep("qe");
    state.pack = "ch15";
    showRoot(true);
    clearSpot();
    showDialog(LINES.ch15[0], true);
    ui.mask.classList.add("qe-clear");
    state.waiting = () => {
      ui.mask.classList.remove("qe-clear");
      state.pack = "ch16";
      showDialog(LINES.ch16[0]);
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
    state.pack = "ch17";
    showDialog(LINES.ch17[0]);
    state.waiting = () => {
      state.pack = "ch18";
      showDialog(LINES.ch18[0]);
      state.waiting = () => finish();
    };
  }

  function finish() {
    state.done = true;
    state.active = false;
    setStep("done");
    hideDialog();
    clearSpot();
    hideBox(ui.spot);
    hideBox(ui.spotB);
    hideBox(ui.spotPlayer);
    hideBox(ui.arrow);
    hideBox(ui.arrowB);
    hideBox(ui.drag);
    ui.root.classList.remove("spot-cut");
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

  function movingStep() {
    return state.step === "find-clue" || state.step === "walk-watch" || state.step === "place-watch";
  }

  function blocksPlay() {
    if (!state.active || state.done) return false;
    if (movingStep() && (!state.pack || state.soft)) return false;
    if (state.step === "qe") return true;
    if (state.lock === "open-book" && !state.pack) return false;
    if (state.pack || state.lock) return true;
    if (state.step === "ch1" || state.step === "envelope" || state.step === "ch2" || state.step === "ch4") return true;
    return false;
  }

  function allowQE() {
    if (!state.active || state.done) return true;
    if (state.step === "qe") return true;
    return !blocksPlay();
  }

  function allowWorld(ent) {
    if (!state.active || state.done) return true;
    if (state.step === "find-clue" || state.step === "sugar-talk") {
      return !!(ent && ent.clueId === TUTOR_CLUE);
    }
    return true;
  }

  function allowHud(id) {
    if (id === "btn-fullscreen" || id === "tutor-skip") return true;
    const g = game();
    if (!state.active || state.done) {
      if (g && (g.dialog || g.coach)) return false;
      return true;
    }
    if (state.pack) return false;
    if (state.lock === "open-book" && id === "btn-book") return true;
    if (id === "book-close") {
      if (!state.lock) return !(g && g.dialog);
      return state.lock === "bag-pick" || state.lock === "close-book" || state.lock === "open-book" || state.lock === "bag-key";
    }
    if (state.lock) return false;
    if (blocksPlay()) return false;
    if (g && (g.dialog || g.coach)) return false;
    return true;
  }

  function allowed(ev) {
    if (!state.lock) return true;
    const t = ev.target;
    if (t.closest && t.closest("#tutor-skip, #btn-fullscreen")) return true;
    if (state.lock === "map-count") {
      return !!(t.closest && (t.closest('[data-status="sugar"]') || t.closest('.place-card[data-loc="sugar"]') || t.closest('.pin[data-loc="sugar"]') || t.closest("#tutor-dialog")));
    }
    if (state.lock === "map-pick") {
      return !!(t.closest && (t.closest('.place-card[data-loc="sugar"]') || t.closest('.pin[data-loc="sugar"]')));
    }
    if (state.lock === "open-book") {
      return !!(t.closest && (
        t.closest("#btn-book")
        || t.closest("#book-close")
        || (t.closest("#dialog button") && (t.textContent.indexOf("翻開紀錄簿") >= 0 || t.textContent.indexOf("關閉") >= 0))
      ));
    }
    if (state.lock === "bag-pick") {
      return !!(t.closest && (t.closest('.tile[data-clue="' + state.clueId + '"]') || t.closest("#book-close") || t.closest("#tutor-dialog")));
    }
    if (state.lock === "bag-key") return true;
    if (state.lock === "to-people") return !!(t.closest && t.closest('#book [data-tab="people"]'));
    if (state.lock === "drop-key") return !!(t.closest && (t.closest("#book .chip") || t.closest("#book .slot")));
    if (state.lock === "to-soup") return !!(t.closest && t.closest('#book [data-tab="soup"]'));
    if (state.lock === "drop-name") return !!(t.closest && (t.closest("#book .chip") || t.closest("#book .slot") || t.closest("#book [data-who]")));
    if (state.lock === "close-book") return !!(t.closest && t.closest("#book-close"));
    if (state.lock === "restore") return true;
    return false;
  }

  function isBookControl(ev) {
    const t = ev.target;
    if (!t.closest) return false;
    return !!t.closest("#book button, #book .tile, #book .chip, #book .slot, #book [data-go], #book .pin, #book .namepick, #btn-submit, #book-close");
  }

  function onPointer(ev) {
    if (!state.active || state.done) return;
    if (ev.target.closest && ev.target.closest("#tutor-skip, #btn-fullscreen")) return;
    if (state.step === "restore" && !state.pack) {
      ev.preventDefault();
      ev.stopPropagation();
      startCloseTalk();
      return;
    }
    if (state.pack || (ui.dialog && !ui.dialog.classList.contains("hidden") && state.step !== "map-pick" && !movingStep())) {
      if (ev.target.closest && ev.target.closest("#tutor-dialog")) {
        ev.preventDefault();
        ev.stopPropagation();
        advanceDialog();
        return;
      }
      if (document.body.classList.contains("book-open") && state.pack) {
        const tile = ev.target.closest && ev.target.closest(".tile");
        const inertTile = tile && (tile.disabled || tile.classList.contains("miss"));
        if (isBookControl(ev) && !inertTile && allowed(ev)) return;
        if (isBookControl(ev) && !inertTile && !allowed(ev)) {
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        advanceDialog();
        return;
      }
      if (ev.target.closest && ev.target.closest("#tutor-skip, #btn-fullscreen, #dlg-buttons button, #book button, #book .tile, #book-close, #btn-book")) return;
      if ((state.lock === "map-pick" || state.step === "map-pick") && allowed(ev)) return;
      if (state.soft && allowed(ev) && !(ev.target.closest && ev.target.closest("#hud, #btn-watch, #btn-book, #btn-leave, .sidebtns, #view"))) return;
      ev.preventDefault();
      ev.stopPropagation();
      advanceDialog();
      return;
    }
    if (state.pack && movingStep()) {
      if (ev.target.closest && ev.target.closest("#tutor-skip, #btn-fullscreen, #dlg-buttons button, #btn-book, #book-close")) return;
      ev.preventDefault();
      ev.stopPropagation();
      advanceDialog();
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
    ui.dialog.addEventListener("click", (ev) => {
      ev.stopPropagation();
      advanceDialog();
    });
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
      if (ev.target.closest && ev.target.closest("#tutor-skip, #tutor-dialog, #btn-fullscreen")) return;
      if (state.pack && ev.target.closest && ev.target.closest("#hud, #btn-watch, #btn-book, #btn-leave, .sidebtns, #view")) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (state.lock && !allowed(ev)) {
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
    window.addEventListener("resize", scheduleResync);
    document.addEventListener("fullscreenchange", scheduleResync);
    document.addEventListener("webkitfullscreenchange", scheduleResync);
    document.addEventListener("scroll", scheduleResync, true);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", scheduleResync);
      window.visualViewport.addEventListener("scroll", scheduleResync);
    }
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
      if (state.pack && (ev.code === "Enter" || ev.code === "Space") && !movingStep()) {
        ev.preventDefault();
        advanceDialog();
        return;
      }
      if (state.step === "restore" && !state.pack && (ev.code === "Enter" || ev.code === "Space")) {
        ev.preventDefault();
        startCloseTalk();
        return;
      }
      if (state.step === "qe" && (ev.code === "KeyQ" || ev.code === "KeyE")) {
        // Keep the Q/E lesson open so the split can rotate in view; the player continues by clicking the dialog.
        return;
      }
      if (state.step === "qe" && (ev.code === "KeyF" || ev.code === "Tab" || ev.code === "KeyM" || ev.code === "Space")) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      if ((state.pack || (game() && game().dialog)) && (ev.code === "Tab" || ev.code === "KeyM")) {
        if (!(state.lock === "open-book" && ev.code === "Tab")) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      }
    }, true);
  }

  function tick() {
    if (!state.active || state.done) {
      clearSpot();
      return;
    }
    const g = game();
    if (!g) return;
    const overlayOpen = !!(g.book || g.screen === "map" || g.dialog || tutorTalking());
    if (overlayOpen || (state.step !== "find-clue" && state.step !== "walk-watch" && state.step !== "place-watch")) {
      hideBox(ui.spotPlayer);
    }
    if (overlayOpen && (state.step === "find-clue" || state.step === "walk-watch" || state.step === "place-watch")) {
      clearSpot();
    }
    if (state.step === "find-clue" && !overlayOpen) pointClue();
    if ((state.step === "bag" || state.step === "bag-pick") && g.book) refreshBookSpot();
    if (state.step === "drop-key") guideKeywordDrop();
    if (state.step === "drop-name" && !state.pack) guideNameDrop();
    if (state.step === "rel-line") guideRelLine();
    if (state.step === "restore" || state.step === "restore-talk") {
      const dial = document.querySelector("#book .donutpane, #book .v2dial, #book .bookbar");
      placeSpot(rectOf(dial), 8);
    }
    if (state.step === "walk-watch" && !overlayOpen) {
      pointWatch();
      if (atWatch()) askPlaceWatch();
    }
    if (state.step === "place-watch" && !overlayOpen) pointWatch();
    if (state.step === "explore" || state.step === "qe") sugarClearTalk();
    syncFrameArrows();
    requestAnimationFrame(tick);
  }

  window.BBNTutorial = {
    blocksPlay: blocksPlay,
    allowQE: allowQE,
    allowWorld: allowWorld,
    allowHud: allowHud,
    advance: advanceDialog,
    hasLine: function () { return !!state.pack; },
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
      if (open) clearWorldGuide();
      if (open && (state.step === "open-book" || state.step === "after-clue")) startBagGuide();
      if (!open && (state.step === "bag" || state.step === "bag-pick" || state.step === "bag-key")) {
        state.pack = null;
        state.waiting = null;
        hideDialog();
        setStep("open-book");
        lockBookButton();
      }
      if (!open && state.step === "close-book") startWatchGuide();
    },
    holdClue: function () {
      if (!state.active || state.done) return false;
      const d = clueDlg();
      return !!(d && d.classList.contains("clue-inspect") && !d.classList.contains("hidden")
        && (state.step === "after-clue" || state.step === "open-book"));
    },
    onDialogClose: function () {
      if (!state.active || state.done) return;
      const g = game();
      if (g && g.book) return;
      const d = clueDlg();
      if (d) d.classList.remove("clue-pending");
      document.body.classList.remove("clue-pending");
      if (state.step === "open-book") lockBookButton();
    },
    onBag: function (id) {
      if (!state.active || state.done) return;
      if ((state.step === "bag-pick" || state.step === "bag") && id === state.clueId) afterBagPick();
    },
    onTab: function (tab) {
      if (!state.active || state.done) return;
      if (tab === "people" && (state.step === "to-people" || state.step === "bag-key")) startPeopleGuide();
      if (tab === "soup" && state.step === "to-soup") startSoupGuide();
    },
    onKeyword: function () {
      if (!state.active || state.done) return;
      if (state.step === "drop-key" || state.step === "people") afterKeyword();
    },
    onName: function () {
      if (!state.active || state.done) return;
      if (state.step === "drop-name") {
      if (relFilled()) afterNamesFilled();
      else {
        scrollStoryToRel();
        guideNameDrop();
      }
      }
    },
    onWatch: function () {
      if (!state.active || state.done) return;
      if (state.step === "place-watch" || state.step === "walk-watch") afterWatchOpen();
    },
    skip: skip,
    syncWorld: function () {
      if (!state.active || state.done) return;
      const g = game();
      if (!g || g.book || g.screen === "map" || g.dialog) return;
      if (state.step === "find-clue") pointClue();
    },
    state: state,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => window.BBNTutorial.boot());
  else window.BBNTutorial.boot();
})();
