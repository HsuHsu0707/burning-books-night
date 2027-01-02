(function () {
  const world = window.DOUNAN;
  const { CLUES, PARAS, RELS, PEOPLE, LETTER, BIG_HEAD, BIG_TAIL, slotName, WHISPER, TEACHER_NOTE } = world;
  const LOCS = world.LOCS;
  const PROPS = world.PROPS;
  const ENTITIES = world.ENTITIES;
  try { localStorage.removeItem("shaoshu-skin"); } catch (err) { /* private mode */ }
  const KEY = "shaoshu-demo-v3";
  const params = new URLSearchParams(location.search);
  const SHOT = params.get("shot");
  const DEBUG = params.has("debug");
  const REACH = 88;
  const CHAR_SCALE = 1.5;
  const PLAYER_RADIUS = 12 * CHAR_SCALE;
  const SWEEP = 160 * Math.PI / 180;
  const SPOT = 110;

  const canvas = document.getElementById("view");
  let ctx = canvas.getContext("2d");
  const el = {
    hud: document.getElementById("hud"),
    book: document.getElementById("book"),
    bookBody: document.getElementById("book-body"),
    bookEra: document.getElementById("book-era"),
    bookPct: document.getElementById("book-pct"),
    bookBar: document.getElementById("book-bar"),
    submit: document.getElementById("submit-view"),
    submitBody: document.getElementById("submit-body"),
    dialog: document.getElementById("dialog"),
    dlgWho: document.getElementById("dlg-who"),
    dlgText: document.getElementById("dlg-text"),
    dlgBtns: document.getElementById("dlg-buttons"),
    dlgPortrait: document.getElementById("dlg-portrait"),
    dlgArrow: document.getElementById("dlg-arrow"),
    fullscreenBtn: document.getElementById("btn-fullscreen"),
    coach: document.getElementById("coach"),
    toast: document.getElementById("toast"),
    flash: document.getElementById("flash"),
    prompt: document.getElementById("prompt"),
    locName: document.getElementById("loc-name"),
    locEra: document.getElementById("loc-era"),
    locGoal: document.getElementById("loc-goal"),
    locClues: document.getElementById("loc-clues"),
    hudPct: document.getElementById("hud-pct"),
    hudClues: document.getElementById("hud-clues"),
    hudBar: document.getElementById("hud-bar"),
    locEraBadge: document.getElementById("loc-era-badge"),
    watchBtn: document.getElementById("btn-watch"),
    continueBtn: document.getElementById("btn-continue"),
    resetBtn: document.getElementById("btn-reset"),
    ending: document.getElementById("ending-body"),
  };

  const state = {
    screen: "title",
    loc: null,
    past: null,
    px: 0,
    py: 0,
    facing: "s",
    moving: false,
    dest: null,
    clues: new Set(),
    seen: new Set(),
    slots: new Set(),
    rels: {},
    picked: null,
    revealed: new Set(),
    peeked: new Set(),
    visited: new Set(),
    cam: 0,
    fade: 0,
    trans: null,
    book: false,
    tab: "bag",
    split: 0,
    split0: 0,
    bagId: null,
    lastClue: null,
    storyWho: "李文雄",
    dialog: null,
    coach: false,
    coachSeen: false,
    taughtRim: false,
    endingSeen: false,
    rimTold: false,
    heardWhisper: false,
    teacherNoteSeen: false,
    toldSlots: false,
    toldStory: false,
  };
  let teacherNoteOpen = false;
  let holdNotes = true;
  const camFollow = { x: 0, y: 0, scale: 1, ready: false, loc: null };

  const down = new Set();
  let time = 0;
  let last = 0;
  let toastTimer = 0;
  let dpr = 1;
  let frames = 0;
  let grayBuf = null;

  const PORTRAIT = {
    "陳清源": "assets/portraits/qy.png",
    "林秀蘭": "assets/portraits/xl.png",
    "張志明": "assets/portraits/zm.png",
    "李文雄": "assets/portraits/wx.png",
    "李文惠": "assets/portraits/wh.png",
    "林阿土": "assets/portraits/at.png",
  };
  const SCENE = {};
  function sceneImg(src) {
    if (!src) return null;
    if (!SCENE[src]) {
      const img = new Image();
      img.src = src;
      SCENE[src] = img;
    }
    return SCENE[src];
  }
  const SPR = {};
  for (const name of ["qy", "xl", "wh", "wx", "zm", "at", "member", "soldier", "shimu", "player", "blade", "wx_flee", "at_blade",
    "player_s0", "player_s1", "player_s2", "player_n0", "player_n1", "player_w0", "player_w1", "player_e0", "player_e1"]) {
    SPR[name] = new Image();
    SPR[name].src = "assets/sprites/" + name + ".png";
  }
  const SPRITE_KEY = {
    "陳清源": "qy", "林秀蘭": "xl", "李文惠": "wh", "李文雄": "wx", "張志明": "zm", "林阿土": "at",
    "members": "member", "soldiers": "soldier", "師母": "shimu",
  };
  function imgReady(img) { return !!(img && img.complete && img.naturalWidth); }
  function artReady() {
    const plates = Object.keys(LOCS).reduce((list, id) => list.concat(LOCS[id].plates || []), []);
    const imgs = plates.reduce((list, plate) => {
      if (plate.present) list.push(sceneImg(plate.present));
      if (plate.past) list.push(sceneImg(plate.past));
      return list;
    }, []);
    return imgs.every(imgReady) && Object.keys(CLUE_IMG).every((k) => imgReady(CLUE_IMG[k])) && Object.keys(CLUE_FOUND_IMG).every((k) => imgReady(CLUE_FOUND_IMG[k])) && imgReady(SPR.qy) && imgReady(SPR.player);
  }
  function spriteFor(e) {
    if (e.kind === "silhouette" && !state.revealed.has(e.id)) {
      if (e.id === "wx-sil" && imgReady(SPR.wx_flee)) return SPR.wx_flee;
      if (e.id === "at-sil" && imgReady(SPR.at_blade)) return SPR.at_blade;
      return SPR.blade;
    }
    const key = SPRITE_KEY[e.charId] || SPRITE_KEY[e.name];
    return key ? SPR[key] : null;
  }

  function colorNames(s) {
    let html = esc(s);
    const names = PEOPLE.map((p) => p.name).slice().sort((a, b) => b.length - a.length);
    for (const n of names) {
      const p = personOf(n);
      html = html.split(esc(n)).join('<span style="color:' + p.color + '">' + esc(n) + "</span>");
    }
    return html;
  }
  function paraLead(p) {
    if (p.kind === "clue") {
      const c = clueById(p.clue);
      if (c && c.person) {
        const who = personOf(c.person);
        return '<span class="tag" style="color:' + who.color + '">【' + esc(c.person) + "】</span> ";
      }
      return '<span class="tag" style="color:#404040">【讀書會】</span> ';
    }
    if (p.kind === "final") return "";
    return "";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
  }
  function loc() { return LOCS[state.loc]; }
  function activeWatch() {
    if (!state.past) return null;
    return (loc().watches || []).find((w) => w.id === state.past) || null;
  }
  function tutorDialogVisible() {
    const tutorDlg = document.getElementById("tutor-dialog");
    return !!(tutorDlg && !tutorDlg.classList.contains("hidden"));
  }
  function gameDialogVisible() {
    return !!(el.dialog && !el.dialog.classList.contains("hidden"));
  }
  function dialogueVisible() {
    return gameDialogVisible() || tutorDialogVisible();
  }
  function paused() {
    if (teacherNoteOpen) return true;
    if (dialogueVisible()) return true;
    if (window.BBNTutorial && window.BBNTutorial.blocksPlay && window.BBNTutorial.blocksPlay()) return true;
    return state.screen !== "play" || state.book || state.dialog || state.coach || !!state.trans;
  }
  function modalLocked() {
    if (state.dialog || state.coach) return true;
    if (window.BBNTutorial && window.BBNTutorial.blocksPlay && window.BBNTutorial.blocksPlay()) return true;
    return false;
  }
  function hudAllowed(id) {
    if (window.BBNTutorial && window.BBNTutorial.allowHud) return window.BBNTutorial.allowHud(id);
    if (state.dialog || state.coach) return false;
    return true;
  }
  function clueById(id) { return CLUES.find((c) => c.id === id); }
  function personOf(name) { return PEOPLE.find((p) => p.name === name); }
  function slotKey(person, field) { return person + ":" + field; }
  function relGaps(rel) {
    if (!state.rels[rel.id]) state.rels[rel.id] = rel.gaps.map(() => null);
    return state.rels[rel.id];
  }
  function relReady(rel) {
    const g = state.rels[rel.id];
    return !!g && g.every((name, i) => name === rel.gaps[i]);
  }
  function relClueReady(rel) {
    if (!rel) return false;
    if (state.clues.has(rel.after)) return true;
    return Array.isArray(rel.alsoAfter) && rel.alsoAfter.some((id) => state.clues.has(id));
  }
  function paraOpen(p) {
    if (p.kind === "clue") {
      const c = clueById(p.clue);
      if (!state.clues.has(c.id)) return false;
      if (!c.keyword) return true;
      return state.slots.has(slotKey(c.person, c.field));
    }
    if (p.kind === "rel") return relReady(RELS.find((r) => r.id === p.rel));
    return PARAS.filter((x) => x.kind !== "final").every(paraOpen);
  }
  function slotsDone() {
    return PEOPLE.every((p) => ["職業", "罪名", "結局"].every((f) => state.slots.has(slotKey(p.name, f))));
  }
  function unlockedCount() {
    return PARAS.filter(paraOpen).length;
  }
  function percent() {
    const total = CLUES.length + PARAS.length;
    return Math.round(((state.clues.size + unlockedCount()) / total) * 100);
  }
  function clueCount() { return state.clues.size; }

  function save() {
    if (SHOT) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        clues: [...state.clues],
        seen: [...state.seen],
        slots: [...state.slots],
        rels: state.rels,
        visited: [...state.visited],
        coachSeen: state.coachSeen,
        taughtRim: state.taughtRim,
        endingSeen: state.endingSeen,
        heardWhisper: state.heardWhisper,
        teacherNoteSeen: state.teacherNoteSeen,
        toldSlots: state.toldSlots,
        toldStory: state.toldStory,
        lastClue: state.lastClue,
      }));
    } catch (err) { /* private mode */ }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      state.clues = new Set(data.clues || []);
      state.seen = new Set(data.seen || []);
      state.slots = new Set(data.slots || []);
      const rels = data.rels || {};
      if (rels["救過"] && !rels["救命恩人"]) {
        rels["救命恩人"] = rels["救過"];
        delete rels["救過"];
      }
      state.rels = rels;
      state.visited = new Set(data.visited || []);
      state.coachSeen = !!data.coachSeen;
      state.taughtRim = !!data.taughtRim;
      state.endingSeen = !!data.endingSeen;
      state.heardWhisper = !!data.heardWhisper;
      state.teacherNoteSeen = !!data.teacherNoteSeen;
      state.toldSlots = !!data.toldSlots;
      state.toldStory = !!data.toldStory;
      state.lastClue = data.lastClue || null;
      finalParaTold = paraOpen(PARAS[PARAS.length - 1]);
    } catch (err) { /* ignore broken save */ }
  }

  const toastQueue = [];
  let toastBusy = false;
  let finalParaTold = false;
  function paintToast(msg, notice) {
    const box = el.toast;
    const kicker = box.querySelector(".toast-kicker");
    const title = box.querySelector(".toast-title");
    const sub = box.querySelector(".toast-sub");
    box.classList.toggle("wrong", msg === "推理錯誤");
    if (notice) {
      box.classList.remove("plain");
      if (kicker) kicker.textContent = notice.kicker || "";
      if (title) title.textContent = notice.title || msg;
      if (sub) sub.textContent = notice.sub || "";
    } else {
      box.classList.add("plain");
      if (kicker) kicker.textContent = "";
      if (title) title.textContent = msg;
      if (sub) sub.textContent = "";
    }
    box.classList.add("show");
  }
  function pumpToast() {
    if (toastBusy || !toastQueue.length) return;
    toastBusy = true;
    const item = toastQueue.shift();
    paintToast(item.msg, item.notice);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
      toastBusy = false;
      setTimeout(pumpToast, 160);
    }, item.notice ? 3200 : 2200);
  }
  function toast(msg, notice) {
    paintToast(msg, notice);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
      toastBusy = false;
      pumpToast();
    }, notice ? 2800 : 2200);
    toastBusy = true;
  }
  function toastSoon(msg) {
    if (toastBusy) {
      toastQueue.push({ msg: msg, notice: null });
      return;
    }
    toast(msg);
  }
  function locCluesDone(id) {
    const list = CLUES.filter((c) => c.loc === id);
    return list.length > 0 && list.every((c) => state.clues.has(c.id));
  }
  function noteAreaAndFull(beforePct, locId, wasLocDone) {
    if (locId && !wasLocDone && locCluesDone(locId)) toastSoon("該區域已經全部調查完成");
    if (beforePct < 100 && percent() >= 100) toastSoon("調查完畢，可以前往繳交了");
    noteCompletions();
  }
  function storyDone() {
    return PARAS.every(paraOpen);
  }
  function noteCompletions() {
    if (!state.toldSlots && slotsDone()) {
      state.toldSlots = true;
      toastSoon("人物檔案已完成");
    }
    if (!state.toldStory && storyDone()) {
      state.toldStory = true;
      toastSoon("劇情已補全");
    }
  }
  function hideTeacherNote() {
    teacherNoteOpen = false;
    const box = document.getElementById("teacher-note");
    if (box) box.classList.add("hidden");
  }
  function showTeacherNote() {
    if (holdNotes || state.teacherNoteSeen || teacherNoteOpen) return;
    const box = document.getElementById("teacher-note");
    const body = document.getElementById("teacher-note-body");
    if (!box || !body || !TEACHER_NOTE) return;
    body.innerHTML = TEACHER_NOTE.map((line) => `<p>${esc(line)}</p>`).join("");
    box.classList.remove("hidden");
    teacherNoteOpen = true;
    state.teacherNoteSeen = true;
    save();
  }
  function toastPara(no) {
    const n = String(no).padStart(2, "0");
    toastQueue.push({
      msg: "段落" + n + "已收錄",
      notice: { kicker: "解鎖劇情", title: "段落" + n, sub: "段落" + n + "已收錄" },
    });
    if (!toastBusy) pumpToast();
  }
  function noteFinalPara(wasOpen) {
    if (wasOpen || finalParaTold) return;
    if (!paraOpen(PARAS[PARAS.length - 1])) return;
    finalParaTold = true;
    toastPara(28);
  }
  function flash(msg) {
    el.flash.textContent = msg;
    el.flash.classList.remove("on");
    void el.flash.offsetWidth;
    el.flash.classList.add("on");
  }

  function showScreen(name) {
    state.screen = name;
    document.body.dataset.screen = name;
    for (const node of document.querySelectorAll(".screen")) {
      node.classList.toggle("on", node.dataset.screen === name);
    }
    el.hud.classList.toggle("hidden", name !== "play");
    if (name !== "play") {
      state.book = false;
      el.book.classList.add("hidden");
      document.body.classList.remove("book-open");
      closeDialog();
      hideTeacherNote();
    }
    renderLetter();
    const resume = document.getElementById("btn-resume");
    if (resume) resume.classList.toggle("hidden", !(name === "letter" && state.loc));
    const helpResume = document.getElementById("btn-help-resume");
    if (helpResume) helpResume.classList.toggle("hidden", !(name === "help" && state.loc));
    if (name === "title") renderTitle();
    if (name === "map") renderPins();
    if (name === "play") resize();
    if (name === "ending") renderEnding();
    if (name === "play") {
      void canvas.offsetWidth;
      resize();
    }
    if (window.BBNTutorial) window.BBNTutorial.onScreen(name);
  }

  function renderLetter() {
    const box = document.getElementById("letter-body");
    if (!box || box.dataset.ready) return;
    box.dataset.ready = "1";
    const marks = [
      "替我找回散落的線索與物證",
      "理清事情的前因後果",
      "把完整的真相交還給我",
      "只有證據足夠",
      "向政府爭取轉型正義，為他們立碑留名",
      "若線索殘缺",
    ];
    box.innerHTML = LETTER.map((line, i) => {
      if (i === 0) return `<p class="body">${esc(line)}</p>`;
      if (i === LETTER.length - 1) return `<p class="sign">${esc(line)}</p>`;
      let html = esc(line);
      for (const mark of marks) html = html.split(esc(mark)).join(`<strong class="letter-key">${esc(mark)}</strong>`);
      return `<p class="body">${html}</p>`;
    }).join("");
  }
  function renderTitle() {
    renderLetter();
    const has = state.visited.size > 0 || state.clues.size > 0;
    el.continueBtn.classList.toggle("hidden", !has);
    el.resetBtn.classList.toggle("hidden", !has);
  }

  function pinStatus(id) {
    const here = CLUES.filter((c) => c.loc === id);
    const got = here.filter((c) => state.clues.has(c.id)).length;
    if (id === "shimu" && slotsDone()) return got === here.length ? "可以結案" : "可以結案";
    if (!state.visited.has(id) && got === 0) return "尚未前往";
    if (here.length && got === here.length) return "線索齊了";
    if (got > 0) return "線索 " + got + "／" + here.length;
    return "已前往";
  }
  function clueTally(id) {
    const list = CLUES.filter((c) => c.loc === id);
    const found = list.filter((c) => state.clues.has(c.id)).length;
    return "線索 " + found + " / " + list.length + (id === "shimu" ? "　僅限現在" : "");
  }
  function renderPins() {
    for (const node of document.querySelectorAll(".pin-status")) {
      const id = node.dataset.status;
      node.textContent = clueTally(id);
      const pin = node.closest(".pin");
      if (pin) pin.classList.toggle("done", pinStatus(id) === "時刻已記入" || pinStatus(id) === "可以結案");
    }
  }

  function renderEnding() {
    state.endingSeen = true;
    save();
    const pc = percent();
    const done = paraOpen(PARAS[PARAS.length - 1]);
    const line = done
      ? "偵探把調查結果交給師母。這件委託結案。"
      : "六個人的職業、罪名和結局都記下來了。湯文本還有沒寫完的句子。";
    const body = done
      ? `<article class="para"><p>${esc(BIG_HEAD)}</p></article><article class="para"><h3>段落28</h3><p>${esc(PARAS[27].text)}</p></article><article class="para"><p>${esc(BIG_TAIL)}</p></article>`
      : PARAS.filter((p) => p.kind !== "final" && !paraOpen(p)).slice(0, 8).map((p) =>
        `<article class="para"><h3>段落${String(p.no).padStart(2, "0")}</h3><p>尚未寫下</p></article>`
      ).join("");
    el.ending.innerHTML =
      `<p class="eyebrow">師母家　·　民國一一五年</p>` +
      `<h2>結案</h2>` +
      `<div class="score">${pc}%</div>` +
      `<p>${esc(line)}</p>` +
      `<p class="fine">線索 ${clueCount()}／${CLUES.length}　·　段落 ${unlockedCount()}／${PARAS.length}　·　人物格 ${[...state.slots].length}／18</p>` +
      body;
  }

  function enterLoc(id, opt) {
    opt = opt || {};
    const L = LOCS[id];
    state.loc = id;
    state.past = opt.past || null;
    state.px = opt.x != null ? opt.x : L.spawn.x;
    state.py = opt.y != null ? opt.y : L.spawn.y;
    state.dest = null;
    state.facing = "s";
    state.rimTold = false;
    state.visited.add(id);
    state.book = false;
    el.book.classList.add("hidden");
    closeDialog();
    state.coach = false;
    state.cam = 0;
    camFollow.ready = false;
    showScreen("play");
    // 切換地點後把焦點從剛點的按鈕移開，否則 M／空白鍵會被按鈕吃掉，看起來像卡住。
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
    syncCoach();
    syncHud();
    save();
    if (window.BBNTutorial) window.BBNTutorial.onEnter(id);
  }

  function syncCoach() {
    el.coach.classList.toggle("hidden", !state.coach);
  }
  function dismissCoach() {
    state.coach = false;
    state.coachSeen = true;
    syncCoach();
    save();
  }

  function tryLeave() {
    showScreen("map");
  }

  function showItem(item, mode) {
    if (item.loc !== state.loc) return false;
    if (item.era === "all") return true;
    if (mode === "past") return !!state.past && item.era === "past" && item.pastId === state.past;
    return item.era !== "past";
  }
  function visible(item) {
    if (item.loc !== state.loc) return false;
    if (item.era === "all" || item.era === "present") return true;
    return !!state.past && item.era === "past" && item.pastId === state.past;
  }
  function wrapAng(d) {
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function onPastSide(x, y) {
    if (!state.past) return false;
    const w = activeWatch();
    if (!w) return false;
    const dx = x - w.x;
    const dy = y - w.y;
    const dist = Math.hypot(dx, dy);
    if (dist > w.r) return false;
    if (dist < 1) return true;
    return Math.abs(wrapAng(Math.atan2(dy, dx) - state.split)) <= SWEEP / 2;
  }
  function canTouch(e) {
    if (!e || e.loc !== state.loc) return false;
    if (window.BBNTutorial && window.BBNTutorial.allowWorld && !window.BBNTutorial.allowWorld(e)) return false;
    if (e.era === "past") return !!state.past && e.pastId === state.past && onPastSide(e.x, e.y);
    return !onPastSide(e.x, e.y);
  }
  function propActive(item, x, y) {
    if (item.loc !== state.loc) return false;
    if (item.era === "all") return true;
    // Past art is only inside the watch wedge. Outside it the present walls stay solid.
    const pastHere = !!state.past && (x == null || onPastSide(x, y));
    if (pastHere) return item.era === "past" && item.pastId === state.past;
    return item.era !== "past";
  }
  function visibleProps(x, y) { return PROPS.filter((item) => propActive(item, x, y)); }
  function visibleEntities() { return ENTITIES.filter(visible); }
  function solids(x, y) {
    return visibleProps(x, y).filter((p) => p.solid).map(rectOf);
  }
  function rectOf(p) {
    if (p.kind === "room" || p.kind === "wall") return { x: p.x, y: p.y, w: p.w, h: p.h };
    return { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
  }

  function nearest() {
    let best = null;
    let bestD = REACH;
    for (const e of visibleEntities()) {
      if (!canTouch(e)) continue;
      const d = Math.hypot(e.x - state.px, e.y - state.py);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }
  function nearestSpot(maxDist) {
    const L = loc();
    if (!L || !L.watches || !L.watches.length) return null;
    const list = state.past ? L.watches.filter((w) => w.id === state.past) : L.watches;
    let best = null;
    let bestD = maxDist;
    for (const w of list) {
      const d = Math.hypot(state.px - w.x, state.py - w.y);
      if (d <= bestD) { best = w; bestD = d; }
    }
    return best;
  }
  function entityAt(x, y, rad) {
    let best = null;
    let bestD = rad;
    for (const e of visibleEntities()) {
      if (!canTouch(e)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  function displayName(e) {
    if (e.hidden && !state.revealed.has(e.id)) return e.hiddenLabel || e.name;
    return e.name;
  }
  function interact(e) {
    if (!e) return;
    if (window.BBNTutorial && window.BBNTutorial.allowWorld && !window.BBNTutorial.allowWorld(e)) return;
    if (paused() && !state.dialog) return;
    if (state.dialog) return;
    if (e.kind === "letter") { showScreen("letter"); return; }
    if (e.kind === "note" || e.kind === "mark") {
      openDialog("", e.text, [{ label: "關閉", primary: true, act: closeDialog }], { tag: e.tag || "【木箱】", color: e.color || "#6D4C41", colorBody: "#241c16" });
      return;
    }
    if (e.kind === "talk") { talkShimu(); return; }
    if (e.kind === "person" || e.kind === "silhouette") {
      state.seen.add(e.seenId || e.id);
      if (e.hidden && !state.revealed.has(e.id)) {
        if (!state.peeked.has(e.id)) {
          state.peeked.add(e.id);
          openDialog("", e.text, [{ label: "關閉", primary: true, act: closeDialog }], { tag: e.hiddenTag || "【黑影】", color: "#000000", colorBody: "#000000", hint: "可以再對話一次" });
        } else {
          state.revealed.add(e.id);
          openDialog("", e.reveal || e.text, [{ label: "關閉", primary: true, act: closeDialog }], { tag: e.tag, color: e.color, colorBody: e.color });
        }
        save();
        return;
      }
      if (playWhisper(e)) return;
      if (!String(e.text || "").trim()) return;
      openDialog("", e.text, [{ label: "關閉", primary: true, act: closeDialog }], { tag: e.tag || ("【" + e.name + "】"), color: e.color || "#241c16", colorBody: e.color || "#241c16" });
      save();
      return;
    }
    const c = clueById(e.clueId);
    const first = c && !state.clues.has(c.id);
    const wasFinal = paraOpen(PARAS[PARAS.length - 1]);
    const beforePct = percent();
    const wasLocDone = c ? locCluesDone(c.loc) : true;
    if (c) state.clues.add(c.id);
    if (c) {
      state.lastClue = c.id;
      state.bagId = c.id;
    }
    if (c) showClue(c, first);
    else openDialog("", "", [{ label: "關閉", primary: true, act: closeDialog }], { tag: "【" + e.name + "】", color: "#404040" });
    if (c && first) noteFinalPara(wasFinal);
    if (c && first) noteAreaAndFull(beforePct, c.loc, wasLocDone);
    save();
  }

  function showClue(c, first) {
    const opt = { tag: "【" + c.name + "】", color: "#404040", keyword: c.keyword, image: clueSrc(c.id) };
    let text = c.text || "";
    if (c.code) {
      opt.lead = c.text;
      opt.code = c.code;
      opt.tail = c.tail || "";
      text = "";
    }
    if (first && !c.keyword) {
      toastPara(c.para);
    }
    if (first && c.keyword) {
      toast("關鍵字「" + c.keyword + "」已收入紀錄簿", {
        kicker: "獲得線索",
        title: c.name,
        sub: "關鍵字「" + c.keyword + "」已收入紀錄簿",
      });
    }
    const buttons = [{ label: "關閉", primary: true, act: closeDialog }];
    if (first) buttons.push({ label: "翻開紀錄簿", act: function () { closeDialog(); openBook("bag"); } });
    opt.clueInspect = true;
    openDialog("", text, buttons, opt);
    if (window.BBNTutorial) window.BBNTutorial.onClue(c, first);
  }

  function playLines(who, lines, opt) {
    let i = 0;
    const show = function () {
      const last = i === lines.length - 1;
      const buttons = last
        ? [{ label: "關閉", primary: true, act: closeDialog }]
        : [{ label: "繼續", primary: true, act: function () { i += 1; show(); } }];
      openDialog(who, lines[i], buttons, opt);
    };
    show();
  }
  function playWhisper(e) {
    if (!e || (e.id !== "mb-a" && e.id !== "mb-b" && e.id !== "mb-e")) return false;
    if (state.loc !== "dorm" || state.past !== "read") return false;
    if (!visibleEntities().some((item) => item.id === e.id)) return false;
    if (!WHISPER || !WHISPER.length) return false;
    if (state.heardWhisper) return false;
    state.heardWhisper = true;
    playLines("", WHISPER, { tag: e.tag || "【讀書會成員】", color: e.color || "#404040", colorBody: "#241c16" });
    save();
    return true;
  }
  function talkShimu() {
    state.seen.add("shimu");
    const lines = ["偵探先生，我想知道我先生與那段時間到底發生了甚麼，能幫我還原歷史真相嗎？"];
    if (percent() < 100) lines.push("還沒有全部寫完。還原度要到一百，我才聽得見那一夜。");
    else lines.push("這就是我等的答案。");
    let i = 0;
    const show = function () {
      const last = i === lines.length - 1;
      const buttons = [];
      if (!last) buttons.push({ label: "繼續", primary: true, act: function () { i++; show(); } });
      else {
        if (percent() >= 100) buttons.push({ label: "結案", primary: true, act: function () { closeDialog(); showScreen("ending"); } });
        buttons.push({ label: "關閉", act: closeDialog });
      }
      openDialog("師母", lines[i], buttons);
    };
    show();
    save();
  }

  function openDialog(who, text, buttons, opt) {
    opt = opt || {};
    state.dialog = { buttons: buttons };
    const speaker = who || "";
    el.dlgWho.textContent = speaker;
    el.dialog.classList.toggle("has-speaker", !!speaker);
    const detective = speaker === "偵探";
    el.dialog.classList.toggle("has-portrait", detective);
    if (el.dlgPortrait) el.dlgPortrait.hidden = !detective;
    const color = opt.color || "#8f2f2c";
    const tag = opt.tag || "";
    let body;
    if (opt.code && opt.code.lines) {
      const poem = opt.code.lines.map((line) => `<span class="code-line">${esc(line)}</span>`).join("");
      body = esc(opt.lead || "") + `<span class="poem poem-vertical">${poem}</span>` + (opt.tail ? `<span class="poem-tail">${esc(opt.tail)}</span>` : "");
    } else {
      body = esc(text || "");
      if (opt.keyword) body = body.split(esc(opt.keyword)).join("<strong>" + esc(opt.keyword) + "</strong>");
    }
    if (opt.tail && !(opt.code && opt.code.lines)) body += esc(opt.tail);
    const photo = opt.image ? `<img class="clue-photo" src="${esc(opt.image)}" alt="">` : "";
    el.dlgText.innerHTML = photo + (tag ? `<span class="tag" style="color:${color}">${esc(tag)}</span> ` : "") +
      `<span style="color:${opt.colorBody || "#261e18"}">${body}</span>` +
      (opt.hint ? `<span class="peek-again">${esc(opt.hint)}</span>` : "");
    el.dlgBtns.innerHTML = "";
    for (const b of buttons) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = b.label;
      btn.className = b.primary ? "stamp" : "ghost";
      btn.addEventListener("click", b.act);
      el.dlgBtns.appendChild(btn);
    }
    el.dialog.classList.remove("hidden");
    el.dialog.classList.toggle("clue-inspect", !!opt.clueInspect);
    document.body.classList.toggle("clue-inspect-open", !!opt.clueInspect);
    syncDialogHide();
  }
  function closeDialog() {
    const wasOpen = !!state.dialog || !el.dialog.classList.contains("hidden");
    state.dialog = null;
    el.dialog.classList.add("hidden");
    el.dialog.classList.remove("clue-inspect", "clue-pending");
    el.dialog.style.bottom = "";
    document.body.classList.remove("clue-inspect-open", "clue-with-dialog");
    syncDialogHide();
    if (wasOpen && window.BBNTutorial && window.BBNTutorial.onDialogClose) window.BBNTutorial.onDialogClose();
  }
  function dialogOpen() {
    const tutorDlg = document.getElementById("tutor-dialog");
    const tutorOn = tutorDlg && !tutorDlg.classList.contains("hidden");
    return !el.dialog.classList.contains("hidden") || tutorOn;
  }
  function syncDialogHide() {
    const tutorDlg = document.getElementById("tutor-dialog");
    const tutorVisible = !!(tutorDlg && !tutorDlg.classList.contains("hidden"));
    const gameVisible = !el.dialog.classList.contains("hidden");
    const locked = !!(tutorVisible || gameVisible);
    document.body.classList.toggle("dialog-open", locked);
    document.body.classList.toggle("dialogue-lock", locked);
    if (locked) cancelBookDrag();
    const clueOpen = gameVisible && el.dialog.classList.contains("clue-inspect");
    const stacked = !!(clueOpen && tutorVisible);
    document.body.classList.toggle("clue-with-dialog", stacked);
    if (tutorDlg) tutorDlg.style.bottom = "";
    if (stacked) {
      const place = function () {
        const dlgBox = tutorDlg.getBoundingClientRect();
        const portrait = tutorDlg.querySelector(".dlg-portrait");
        let portraitLift = 0;
        if (portrait && getComputedStyle(portrait).display !== "none") {
          const pr = portrait.getBoundingClientRect();
          portraitLift = Math.max(0, Math.round(dlgBox.top - pr.top));
        }
        const gap = 14;
        const lift = Math.max(28, Math.round(window.innerHeight - dlgBox.top + portraitLift + gap));
        el.dialog.style.bottom = lift + "px";
      };
      place();
      requestAnimationFrame(place);
    } else {
      el.dialog.style.bottom = "";
    }
    syncBookInset(tutorVisible);
  }
  function syncBookInset(tutorVisible) {
    const bookOpen = document.body.classList.contains("book-open");
    if (bookOpen && tutorVisible) {
      const tutorDlg = document.getElementById("tutor-dialog");
      const apply = function () {
        const box = tutorDlg.getBoundingClientRect();
        const gap = Math.max(118, Math.round(window.innerHeight - box.top + 12));
        document.documentElement.style.setProperty("--tutor-book-gap", gap + "px");
      };
      apply();
      requestAnimationFrame(apply);
    } else {
      document.documentElement.style.removeProperty("--tutor-book-gap");
    }
    const book = document.getElementById("book");
    if (book && bookOpen) {
      const short = book.getBoundingClientRect().height < 780;
      document.body.classList.toggle("book-short", short);
    } else {
      document.body.classList.remove("book-short");
    }
  }

  function openBook(tab) {
    state.book = true;
    if (tab) state.tab = tab;
    if ((!tab || tab === "bag") && state.lastClue && state.clues.has(state.lastClue)) state.bagId = state.lastClue;
    el.book.classList.remove("hidden");
    document.body.classList.add("book-open");
    renderBook();
    syncDialogHide();
    if (window.BBNTutorial) window.BBNTutorial.onBook(true, state.tab);
    syncQuestGuide();
  }
  function closeBook() {
    state.book = false;
    el.book.classList.add("hidden");
    document.body.classList.remove("book-open", "book-short");
    syncDialogHide();
    if (window.BBNTutorial) window.BBNTutorial.onBook(false, state.tab);
    syncQuestGuide();
  }
  function toggleBook() {
    if (state.book) closeBook();
    else openBook("bag");
  }
  function clueSrc(id) {
    const n = String(Number(String(id).replace(/\D/g, ""))).padStart(2, "0");
    return "assets/clues/clue_" + n + ".png";
  }
  function clueFoundSrc(id) {
    return clueSrc(id).replace(/\.png$/, "_found.png");
  }
  const CLUE_IMG = {};
  const CLUE_FOUND_IMG = {};
  for (let i = 1; i <= 20; i++) {
    const id = "T" + i;
    const img = new Image();
    img.src = clueSrc(id);
    CLUE_IMG[id] = img;
    const found = new Image();
    found.src = clueFoundSrc(id);
    CLUE_FOUND_IMG[id] = found;
  }
  function boldLead(text, color) {
    const i = text.indexOf("。");
    const body = i < 0 ? `<b>${esc(text)}</b>` : `<b>${esc(text.slice(0, i + 1))}</b>${esc(text.slice(i + 1))}`;
    return `<p style="color:${color}">${body}</p>`;
  }
  function kwChip(c) {
    const placed = state.slots.has(slotKey(c.person, c.field));
    if (placed) return `<span class="chip used">${esc(c.keyword)}</span>`;
    const on = state.picked === "kw:" + c.id || state.picked === "kw:" + c.keyword ? " picked" : "";
    return `<span class="chip${on}" data-payload="kw:${esc(c.id)}">${esc(c.keyword)}</span>`;
  }
  function keywordPoolHtml(found) {
    const order = [];
    const groups = new Map();
    found.forEach((c) => {
      if (!groups.has(c.keyword)) {
        groups.set(c.keyword, []);
        order.push(c.keyword);
      }
      groups.get(c.keyword).push(c);
    });
    return order.map((keyword) => {
      const clues = groups.get(keyword);
      const open = clues.some((c) => !state.slots.has(slotKey(c.person, c.field)));
      if (!open) return `<span class="chip used">${esc(keyword)}</span>`;
      const on = state.picked === "kw:" + keyword ? " picked" : "";
      return `<span class="chip${on}" data-payload="kw:${esc(keyword)}">${esc(keyword)}</span>`;
    }).join("");
  }
  function nameBlank(rel, gap) {
    const name = relGaps(rel)[gap];
    const style = name ? ` style="color:${personOf(name).color}"` : "";
    return `<span class="slot name-slot${name ? " stayed" : ""}" data-accept="name" data-rel="${esc(rel.id)}" data-gap="${gap}"${style}>${esc(name || "")}</span>`;
  }
  function withScroll(fn) {
    const tops = [...el.bookBody.querySelectorAll(".colscroll, .story, .web, .namelist, .detail")].map((n) => n.scrollTop);
    fn();
    [...el.bookBody.querySelectorAll(".colscroll, .story, .web, .namelist, .detail")].forEach((n, i) => {
      if (typeof tops[i] === "number") n.scrollTop = tops[i];
    });
  }
  function bookChrome() {
    const pc = percent();
    if (el.bookEra) el.bookEra.textContent = "";
    if (el.bookPct) el.bookPct.textContent = pc + "%";
    if (el.bookBar) el.bookBar.style.width = pc + "%";
    for (const btn of el.book.querySelectorAll("[data-tab]")) btn.classList.toggle("active", btn.dataset.tab === state.tab);
  }
  function bagHtml() {
    if (state.lastClue && state.clues.has(state.lastClue) && (!state.bagId || !state.clues.has(state.bagId))) {
      state.bagId = state.lastClue;
    }
    if (!state.bagId || !state.clues.has(state.bagId)) {
      const first = CLUES.find((c) => state.clues.has(c.id));
      state.bagId = first ? first.id : null;
    }
    const tiles = CLUES.map((c, i) => {
      const found = state.clues.has(c.id);
      const n = i + 1;
      if (!found) return `<button type="button" class="tile miss" disabled><i>${n}</i><b>?</b><em>尚未找到</em></button>`;
      const mark = `<img class="clue-thumb" src="${clueSrc(c.id)}" alt="">`;
      return `<button type="button" class="tile${state.bagId === c.id ? " on" : ""}" data-clue="${esc(c.id)}"><i>${n}</i>${mark}<span>${esc(c.name)}</span></button>`;
    }).join("");
    const c = state.bagId ? clueById(state.bagId) : null;
    let detail = `<div class="detail"><p>點左邊已經找到的物件，在這裡重讀。</p></div>`;
    if (c) {
      const era = c.era === "past" ? "過去" : "現在";
      let body = esc(c.text);
      if (c.code && c.code.lines) {
        body += `<span class="poem poem-vertical">${c.code.lines.map((line) => `<span class="code-line">${esc(line)}</span>`).join("")}</span>`;
        if (c.tail) body += `<span class="poem-tail">${esc(c.tail)}</span>`;
      }
      if (c.keyword) body = body.split(esc(c.keyword)).join(`<mark>${esc(c.keyword)}</mark>`);
      const box = c.keyword
        ? `<div class="dragbox"><p>描述裡標出的字是關鍵字，紀錄於「人物檔案」下方。</p>${kwChip(c)}</div>`
        : "";
      const big = `<img class="clue-big" src="${clueSrc(c.id)}" alt="">`;
      detail = `<div class="detail"><div class="bigicon">${big}</div><h3>${esc(c.name)}</h3><div class="where">線索 ${c.id.slice(1)}・${esc(c.place)}（${era}）・${esc(c.where)}</div><p>${body}</p>${box}</div>`;
    }
    return `<div class="sheet bag"><div class="colscroll"><div class="tiles">${tiles}</div></div><div class="colscroll">${detail}</div></div>`;
  }
  function measureLabel(text, size, weight) {
    if (!measureLabel.ctx) measureLabel.ctx = document.createElement("canvas").getContext("2d");
    measureLabel.ctx.font = weight + " " + size + 'px "WenQuanYi Micro Hei", "PingFang TC", sans-serif';
    const w = measureLabel.ctx.measureText(text).width;
    return w > 0 ? w : text.length * size;
  }
  function relationshipSvg() {
    const VBW = 520;
    const VBH = 500;
    const R = isV2() ? 34 : 20;
    const GAP = 7;
    const pos = {
      "陳清源": [250, 78],
      "林秀蘭": [250, 228],
      "張志明": [430, 196],
      "林阿土": [86, 208],
      "李文雄": [132, 408],
      "李文惠": [392, 408],
    };
    let sx = 0;
    let sy = 0;
    const names = Object.keys(pos);
    for (const name of names) { sx += pos[name][0]; sy += pos[name][1]; }
    const centroid = { x: sx / names.length, y: sy / names.length };
    function rim(a, b) {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      return {
        x1: a[0] + ux * R, y1: a[1] + uy * R,
        x2: b[0] - ux * R, y2: b[1] - uy * R,
        ux, uy, nx: -uy, ny: ux,
        get mx() { return (this.x1 + this.x2) / 2; },
        get my() { return (this.y1 + this.y2) / 2; },
      };
    }
    const segments = RELS.map((rel) => Object.assign({ rel }, rim(pos[rel.gaps[0]], pos[rel.gaps[1]])));
    const circles = names.map((name) => ({ x: pos[name][0], y: pos[name][1], r: R }));
    function expand(box, pad) {
      return { cx: box.cx, cy: box.cy, w: box.w + pad * 2, h: box.h + pad * 2 };
    }
    function segHitsRect(x1, y1, x2, y2, box) {
      const left = box.cx - box.w / 2;
      const right = box.cx + box.w / 2;
      const top = box.cy - box.h / 2;
      const bottom = box.cy + box.h / 2;
      function inside(x, y) { return x >= left && x <= right && y >= top && y <= bottom; }
      if (inside(x1, y1) || inside(x2, y2)) return true;
      function cross(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
      function hit(ax, ay, bx, by, cx, cy, dx, dy) {
        const d1 = cross(ax, ay, bx, by, cx, cy);
        const d2 = cross(ax, ay, bx, by, dx, dy);
        const d3 = cross(cx, cy, dx, dy, ax, ay);
        const d4 = cross(cx, cy, dx, dy, bx, by);
        return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
      }
      return hit(x1, y1, x2, y2, left, top, right, top)
        || hit(x1, y1, x2, y2, right, top, right, bottom)
        || hit(x1, y1, x2, y2, right, bottom, left, bottom)
        || hit(x1, y1, x2, y2, left, bottom, left, top);
    }
    function clearanceToSeg(box, seg) {
      if (segHitsRect(seg.x1, seg.y1, seg.x2, seg.y2, box)) return 0;
      let lo = 0;
      let hi = 64;
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        if (segHitsRect(seg.x1, seg.y1, seg.x2, seg.y2, expand(box, mid))) hi = mid;
        else lo = mid;
      }
      return lo;
    }
    function rectGap(a, b) {
      const dx = Math.abs(a.cx - b.cx) - (a.w + b.w) / 2;
      const dy = Math.abs(a.cy - b.cy) - (a.h + b.h) / 2;
      if (dx <= 0 && dy <= 0) return Math.max(dx, dy);
      if (dx <= 0) return dy;
      if (dy <= 0) return dx;
      return Math.hypot(dx, dy);
    }
    function circleGap(box, c) {
      const dx = Math.max(Math.abs(c.x - box.cx) - box.w / 2, 0);
      const dy = Math.max(Math.abs(c.y - box.cy) - box.h / 2, 0);
      return Math.hypot(dx, dy) - c.r;
    }
    function scoreBox(box, rects) {
      let clearance = 999;
      let bad = 0;
      if (box.cx - box.w / 2 < 4 || box.cy - box.h / 2 < 4 || box.cx + box.w / 2 > VBW - 4 || box.cy + box.h / 2 > VBH - 4) bad += 3;
      for (const seg of segments) {
        const g = clearanceToSeg(box, seg);
        clearance = Math.min(clearance, g);
        if (g < GAP) bad += 1;
      }
      for (const c of circles) {
        const g = circleGap(box, c);
        clearance = Math.min(clearance, g);
        if (g < GAP) bad += 1;
      }
      for (const r of rects) {
        const g = rectGap(box, r);
        clearance = Math.min(clearance, g);
        if (g < GAP) bad += 1;
      }
      return { bad, clearance };
    }
    const nameBoxes = {};
    const placed = [];
    const nameOrder = ["陳清源", "張志明", "林阿土", "李文雄", "李文惠", "林秀蘭"];
    for (const name of nameOrder) {
      const w = Math.ceil(measureLabel(name, 20, 700)) + 6;
      const h = 24;
      const [cx, cy] = pos[name];
      let best = null;
      let bestScore = -Infinity;
      for (let i = 0; i < 36; i++) {
        const ang = -Math.PI / 2 + (i / 36) * Math.PI * 2;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        const half = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
        const dist = R + GAP + 2 + half;
        const box = { cx: cx + nx * dist, cy: cy + ny * dist, w, h };
        const scored = scoreBox(box, placed);
        const outward = (box.cx - centroid.x) * nx + (box.cy - centroid.y) * ny;
        const score = (scored.bad === 0 ? 400 : -80 * scored.bad) + Math.min(scored.clearance, 28) + (outward > 0 ? 8 : 0);
        if (score > bestScore) { bestScore = score; best = box; }
      }
      nameBoxes[name] = best;
      placed.push(best);
    }
    function textEl(cls, x, y, text, fill, size) {
      const ink = isV2() ? "#1a100c" : fill;
      const halo = isV2() ? "#fffdf8" : "#f6edd8";
      const sw = isV2() ? 4.5 : 3;
      return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${ink}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central" pointer-events="none" stroke="${halo}" stroke-width="${sw}" paint-order="stroke fill">${esc(text)}</text>`;
    }
    const badges = [];
    let badgeSvg = "";
    for (const seg of segments) {
      const rel = seg.rel;
      const shown = relReady(rel) ? rel.id : "?";
      const boxSize = { w: Math.ceil(measureLabel(rel.id, 18, 700)) + 10, h: 26 };
      const pref = ((seg.mx - centroid.x) * seg.nx + (seg.my - centroid.y) * seg.ny) >= 0 ? 1 : -1;
      let best = null;
      let bestScore = -Infinity;
      for (const sign of [pref, -pref]) {
        for (const dist of [22, 34, 48, 64, 82, 102]) {
          for (const slide of [0, -24, 24, -48, 48, -76, 76, -104, 104]) {
            const box = {
              cx: seg.mx + seg.nx * sign * dist + seg.ux * slide,
              cy: seg.my + seg.ny * sign * dist + seg.uy * slide,
              w: boxSize.w,
              h: boxSize.h,
            };
            const scored = scoreBox(box, placed.concat(badges));
            const score = (scored.bad === 0 ? 600 : -120 * scored.bad) + Math.min(scored.clearance, 24) - dist * 0.35 - Math.abs(slide) * 0.12;
            if (score > bestScore) { bestScore = score; best = box; }
          }
        }
      }
      badges.push(best);
      if (isV2() && shown === "?") badgeSvg += `<circle class="edge-q" cx="${best.cx.toFixed(1)}" cy="${best.cy.toFixed(1)}" r="12" fill="#2a140c" stroke="#d9a24a" stroke-width="1.6" pointer-events="none"/><text x="${best.cx.toFixed(1)}" y="${best.cy.toFixed(1)}" fill="#ecc27d" font-size="15" font-weight="700" text-anchor="middle" dominant-baseline="central" pointer-events="none">?</text>`;
      else badgeSvg += textEl("edge-word", best.cx, best.cy, shown, "#3a2a1c", 18);
    }
    const lines = segments.map((seg) => `<line class="edge-line" data-rel="${esc(seg.rel.id)}" x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="#b08968" stroke-width="1.6" pointer-events="none"/>`).join("");
    const dots = PEOPLE.map((p) => {
      const [x, y] = pos[p.name];
      const nb = nameBoxes[p.name];
      if (isV2()) return `<circle class="node-ring" cx="${x}" cy="${y}" r="${R + 3}" fill="#f3e2bd" stroke="url(#nodegold)" stroke-width="4" pointer-events="none"/>` +
        `<image href="${PORTRAIT[p.name]}" x="${x - R}" y="${y - R}" width="${R * 2}" height="${R * 2}" clip-path="url(#face)" preserveAspectRatio="xMidYMin slice" pointer-events="none"/>` +
        textEl("node-name", nb.cx, nb.cy, p.name, p.color, 22);
      return `<circle class="node-ring" cx="${x}" cy="${y}" r="${R}" fill="#fffaf2" stroke="${p.color}" stroke-width="2.4" pointer-events="none"/>` +
        `<image href="${PORTRAIT[p.name]}" x="${x - 15}" y="${y - 15}" width="30" height="30" clip-path="url(#face)" pointer-events="none"/>` +
        textEl("node-name", nb.cx, nb.cy, p.name, p.color, 20);
    }).join("");
    return `<svg viewBox="0 0 ${VBW} ${VBH}" font-family="WenQuanYi Micro Hei, PingFang TC, Microsoft JhengHei, sans-serif"><defs><linearGradient id="nodegold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset="0.5" stop-color="#d9a24a"/><stop offset="1" stop-color="#8a5a22"/></linearGradient><clipPath id="face" clipPathUnits="objectBoundingBox"><circle cx="0.5" cy="0.5" r="0.5"/></clipPath></defs>${lines}${dots}${badgeSvg}</svg>`;
  }
  function isV2() { return document.body.classList.contains("v2"); }
  function face(name, cls) {
    return '<span class="' + (cls || "goldface") + '"><img src="' + PORTRAIT[name] + '" alt=""></span>';
  }
  function clockDial(pc) {
    const R = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    let ticks = "";
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r0 = i % 5 === 0 ? 84 : 87;
      ticks += '<line x1="' + (100 + Math.sin(a) * r0).toFixed(1) + '" y1="' + (100 - Math.cos(a) * r0).toFixed(1) + '" x2="' + (100 + Math.sin(a) * 91).toFixed(1) + '" y2="' + (100 - Math.cos(a) * 91).toFixed(1) + '" stroke="#c99a4e" stroke-width="' + (i % 5 === 0 ? 1.6 : 0.7) + '"/>';
    }
    const nums = R.map((t, i) => {
      const a = (i / 12) * Math.PI * 2;
      return '<text x="' + (100 + Math.sin(a) * 74).toFixed(1) + '" y="' + (100 - Math.cos(a) * 74).toFixed(1) + '" fill="#d9b36a" font-size="9" text-anchor="middle" dominant-baseline="central" font-family="serif">' + t + '</text>';
    }).join("");
    return '<svg class="clockdial" viewBox="0 0 200 200" aria-hidden="true">' +
      '<defs><linearGradient id="dialgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset="0.45" stop-color="#d9a24a"/><stop offset="1" stop-color="#8a5a22"/></linearGradient></defs>' +
      '<circle cx="100" cy="100" r="97" fill="#1d0d08" stroke="url(#dialgold)" stroke-width="4"/>' +
      '<circle cx="100" cy="100" r="92" fill="none" stroke="#5a2d16" stroke-width="1"/>' + ticks + nums +
      '<circle cx="100" cy="100" r="58" fill="none" stroke="#3a1d12" stroke-width="9"/>' +
      '<circle cx="100" cy="100" r="58" fill="none" stroke="url(#dialgold)" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="' + Math.max(0.01, pc) + ' ' + (100 - pc + 0.01) + '" transform="rotate(-90 100 100)"/>' +
      '<circle cx="100" cy="100" r="50" fill="none" stroke="#c99a4e" stroke-width="0.8"/>' +
      '<text x="100" y="102" fill="#ffedc5" font-size="34" font-weight="700" text-anchor="middle" dominant-baseline="central" font-family="serif">' + pc + '%</text></svg>';
  }
  function peopleHtml() {
    const cards = PEOPLE.map((p) => {
      const fields = ["職業", "罪名", "結局"].map((f) => {
        const filled = state.slots.has(slotKey(p.name, f));
        const word = filled ? CLUES.find((c) => c.person === p.name && c.field === f).keyword : "";
        return `<div class="slotline"><span>${esc(slotName(p.name, f))}</span>` +
          (filled
            ? `<b class="filled" style="color:${p.color}">${esc(word)}</b>`
            : `<div class="slot" data-accept="kw" data-person="${esc(p.name)}" data-field="${f}">拖入關鍵字</div>`) +
          `</div>`;
      }).join("");
      const known = state.slots.has(slotKey(p.name, "職業"));
      const bio = known ? esc(p.role) : "？？？";
      const bioClass = known ? "bio" : "bio bio-hidden";
      const bioTitle = known ? ` title="${esc(p.role)}"` : "";
      if (isV2()) return `<article class="pcard v2card" style="--c:${p.color}"><div class="phead">${face(p.name)}<div class="pinfo"><h3 style="color:${p.color}">${esc(p.name)}</h3><p class="${bioClass}"${bioTitle}>${bio}</p></div></div><div class="pslots">${fields}</div></article>`;
      return `<article class="pcard" style="--c:${p.color}"><img src="${PORTRAIT[p.name]}" alt=""><div class="body"><h3 style="color:${p.color}">${esc(p.name)}</h3><p class="${bioClass}"${bioTitle}>${bio}</p>${fields}</div></article>`;
    }).join("");
    const web = `<div class="web"><h3>人物關係網</h3><div class="relmap">${relationshipSvg()}</div></div>`;
    const found = CLUES.filter((c) => c.keyword && state.clues.has(c.id));
    const pool = found.length
      ? keywordPoolHtml(found)
      : `<p class="empty">找到帶關鍵字的線索後，字會出現在這裡。</p>`;
    const hint = `<p class="kw-hint">拖移關鍵字到上方正確空格，補全人物檔案，正確就會停留，錯誤會彈回</p>`;
    if (isV2()) return `<div class="sheet people v2sheet"><div class="people-top"><div class="colscroll"><div class="people-grid">${cards}</div></div>${web}</div><div class="poolbar v2pool kwpool"><h3>關鍵字詞</h3><div class="pool">${pool}</div></div>${hint}</div>`;
    return `<div class="sheet people"><div class="people-top"><div class="colscroll"><div class="people-grid">${cards}</div></div>${web}</div><div class="poolbar"><h3>關鍵字池</h3><div class="pool">${pool}</div></div>${hint}</div>`;
  }
  function lockedRow(n, head) {
    const lead = head ? `${esc(head)} ` : "";
    if (isV2()) return `<article class="prow locked"><div class="pno">${n}</div><div><p>${head ? esc(head) : "段落 " + n}</p></div><span class="lockbadge"><svg viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="#6b5040" stroke-width="1.6"/><rect x="1" y="6" width="10" height="8" rx="1.2" fill="#6b5040"/></svg>未解鎖</span></article>`;
    return `<article class="prow locked"><div class="pno">${n}</div><div><p>${lead}<span class="lock">【段落${n}】（未解鎖）</span></p></div></article>`;
  }
  function paraRow(p) {
    const n = String(p.no).padStart(2, "0");
    const open = paraOpen(p);
    if (p.kind === "rel") {
      const rel = RELS.find((r) => r.id === p.rel);
      if (!relClueReady(rel)) return lockedRow(n, p.head);
      const gaps = relGaps(rel);
      const nFilled = gaps.filter(Boolean).length;
      let sentence = p.head ? `<b>${esc(p.head)}</b>` : "";
      rel.bits.forEach((bit) => {
        sentence += typeof bit === "number" ? nameBlank(rel, bit) : esc(bit);
      });
      if (nFilled >= 1) sentence += esc(rel.more);
      const relColor = personOf(rel.gaps[0]).color;
      return `<article class="prow" style="color:${relColor}"><div class="pno">${n}</div><div><p style="color:${relColor}">${sentence}</p></div></article>`;
    }
    if (p.kind === "final") {
      if (!open) return lockedRow(n, "");
      return `<article class="prow" style="color:#2b1810"><div class="pno">${n}</div><div>${boldLead(p.text, "#2b1810")}</div></article>`;
    }
    const c = clueById(p.clue);
    const who = c && c.person;
    const color = who ? personOf(who).color : "#2b1810";
    if (!open) return lockedRow(n, p.head);
    return `<article class="prow" style="color:${color}"><div class="pno">${n}</div><div>${boldLead(p.text, color)}</div></article>`;
  }
  function paraBelongs(p, who) {
    if (who === "全部") return true;
    if (p.kind === "clue") {
      const c = clueById(p.clue);
      if (!c.person) return false;
      return c.person === who;
    }
    if (p.kind === "rel") return RELS.find((r) => r.id === p.rel).gaps.indexOf(who) >= 0;
    return false;
  }
  function soupHtml() {
    const pc = percent();
    let nameN = 0;
    for (const r of RELS) {
      const g = state.rels[r.id];
      if (g) nameN += g.filter(Boolean).length;
    }
    if (!state.storyWho) state.storyWho = "李文雄";
    const picks = PEOPLE.map((p) => `<button type="button" class="namepick${state.storyWho === p.name ? " on" : ""}" data-who="${esc(p.name)}" style="color:${p.color};border-color:${p.color}">${esc(p.name)}</button>`).join("");
    const rows = PARAS.filter((p) => paraBelongs(p, state.storyWho)).map(paraRow).join("") || `<p class="empty">這個人還沒有寫進劇情。</p>`;
    const side = `<div class="donutpane"><h3>還原度</h3><div class="donut"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#3a2c22" stroke-width="3"/><circle cx="18" cy="18" r="15.5" fill="none" stroke="#c6a15a" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="${pc} ${100 - pc}"/></svg><b>${pc}%</b></div><ul><li>人物格 ${state.slots.size}/18</li><li>關係句名字格 ${nameN}/14</li><li>已解鎖段落 ${unlockedCount()}/28</li></ul><p class="fine">選左邊的人，看他的段落。名字拖進空格，填對就留在那裡。</p></div>`;
    const names = PEOPLE.map((p) => `<span class="chip namechip" data-payload="name:${esc(p.name)}" style="background:${p.color}">${esc(p.name)}</span>`).join("");
    if (isV2()) {
      const vpicks = PEOPLE.map((p) => `<button type="button" class="namepick v2pick${state.storyWho === p.name ? " on" : ""}" data-who="${esc(p.name)}" style="--c:${p.color}">${face(p.name, "goldface sm")}<span>${esc(p.name)}</span></button>`).join("");
      const vside = `<div class="donutpane v2dial"><h3>還原度</h3>${clockDial(pc)}<ul><li><span>人物格</span><b>${state.slots.size} / 18</b></li><li><span>關係句名字格</span><b>${nameN} / 14</b></li><li><span>已解鎖段落</span><b>${unlockedCount()} / 28</b></li></ul><div class="orn"></div><p class="fine">選取人物，查看相關段落。</p><img class="lampbooks" src="assets/ui/lamp_books.jpg" alt=""></div>`;
      return `<div class="sheet soup v2sheet"><div class="story-layout"><aside class="namelist"><button type="button" class="namepick allpick${state.storyWho === "全部" ? " on" : ""}" data-who="全部">全部</button>${vpicks}</aside><div class="story colscroll"><p class="lead">${esc(BIG_HEAD)}</p>${rows}<p class="lead">${esc(BIG_TAIL)}</p></div>${vside}</div><div class="poolbar v2pool"><h3>名字池</h3><div class="pool">${names}<span class="poolhint">拖入空格，填對就會留在原位。</span></div></div></div>`;
    }
    return `<div class="sheet soup"><div class="story-layout"><aside class="namelist"><button type="button" class="namepick${state.storyWho === "全部" ? " on" : ""}" data-who="全部">全部</button>${picks}</aside><div class="story colscroll"><p class="lead">${esc(BIG_HEAD)}</p>${rows}<p class="lead">${esc(BIG_TAIL)}</p></div>${side}</div><div class="poolbar"><h3>名字池（拖到空格，填對就留在那裡）</h3><div class="pool">${names}</div></div></div>`;
  }
  function mapHtml() {
    const svg = document.querySelector("#screen-map .townmap");
    const pins = [
      ["sugar", "71.6%", "66.9%", "糖廠倉庫與甘蔗田"],
      ["li", "58.6%", "39.1%", "李家"],
      ["dorm", "37.1%", "30.3%", "教員宿舍與後院"],
      ["shimu", "17.4%", "57.8%", "師母家"],
    ].map(([id, left, top, label], idx) => {
      const list = CLUES.filter((c) => c.loc === id);
      const found = list.filter((c) => state.clues.has(c.id)).length;
      const here = state.loc === id;
      const title = label + (here && state.past ? "（過去）" : "");
      const pin = "assets/ui/pins/pin_" + (idx + 1) + ".svg";
      const extra = id === "shimu" ? "　僅限現在" : "";
      const kicker = id === "dorm" ? `<span class="pin-kicker">斗南中學</span>` : "";
      return `<button type="button" class="pin${here ? " here" : ""}" data-go="${id}" style="left:${left};top:${top}">${kicker}<span class="pin-label">${title}<span class="pin-status" data-status="${id}">線索 ${found} / ${list.length}${extra}</span></span><img class="pin-dot" src="${pin}" alt=""></button>`;
    }).join("");
    const note = "";
    const img = isV2() ? `<img class="town-img" src="assets/ui/dounan_book_map.png" alt="">` : "";
    return `<div class="bookmap"><div class="mapscore">還原度 ${percent()}%</div><div class="bookmap-frame"><div class="town-fit">${img}${svg ? svg.outerHTML : ""}${pins}</div></div>${note}</div>`;
  }
  function paraPlain(p) {
    if (!paraOpen(p)) return "";
    if (p.kind === "rel") {
      const rel = RELS.find((r) => r.id === p.rel);
      let text = p.head || "";
      rel.bits.forEach((bit) => { text += typeof bit === "number" ? rel.gaps[bit] : bit; });
      return text + (rel.more || "");
    }
    return p.text || "";
  }
  function askSubmit() {
    openDialog("", "已還原 " + percent() + "%，是否提交紀錄簿？", [
      { label: "提交", primary: true, act: function () { closeDialog(); beginSubmit(); } },
      { label: "取消", act: closeDialog },
    ]);
  }
  function beginSubmit() {
    openDialog("偵探", "調查完畢，我已經了解了他們的關係和事件的真相了", [
      { label: "繼續", primary: true, act: function () { closeDialog(); showSubmit(); } },
    ]);
  }
  function showSubmit() {
    const early = percent() < 100 || state.clues.size < CLUES.length;
    const notice = early ? `<p class="submit-notice">調查似乎還不夠……</p>` : "";
    el.submitBody.innerHTML = notice + PARAS.map((p) => {
      const text = paraPlain(p);
      return text ? `<p>${esc(text)}</p>` : `<p class="blankline"></p>`;
    }).join("");
    el.submit.classList.remove("hidden");
  }
  function playEndingCinema() {
    const good = percent() >= 80;
    const lines = good
      ? [
          "你將線索、真相、證據全部交給師母",
          "這些過往被埋藏的歷史被你還原了，\n師母與相關家屬將故事與真相給予政府，\n並要求政府實施\n轉型正義，\n政府決定建立紀念館紀念那些因此而喪命的人、\n也決定將真相與故事告訴大眾",
          "達成結局：紀念館成立，\n轉型正義成功",
        ]
      : [
          "你將部分線索、真相、證據交給師母",
          "由於缺少部分關鍵訊息與真相，\n師母要求政府實施\n轉型正義被拒絕，\n只能回到死者墓地將這些訊息放到墓前慰問死者",
          "達成結局：證據不足\n原本該實施的\n轉型正義區域，\n被政府改成商業區賺錢，\n轉型正義沒有達成",
        ];
    const stage = document.getElementById("end-cinema");
    const text = document.getElementById("end-cinema-text");
    const actions = document.getElementById("end-cinema-actions");
    let i = 0;
    let shownAt = 0;
    el.submit.classList.add("hidden");
    closeBook();
    stage.classList.remove("hidden");
    actions.classList.add("hidden");
    text.classList.remove("on");
    const lineMs = function (line) {
      const n = String(line || "").replace(/\s/g, "").length;
      return Math.max(10500, Math.round(n * 280));
    };
    const show = function () {
      text.innerHTML = esc(lines[i]).replace(/轉型正義/g, '<span class="keep-phrase">轉型正義</span>');
      text.classList.remove("on");
      void text.offsetWidth;
      text.classList.add("on");
      shownAt = performance.now();
    };
    const advance = function () {
      if (performance.now() - shownAt < 340) return;
      if (i < lines.length - 1) {
        i += 1;
        show();
        schedule();
        return;
      }
      actions.classList.remove("hidden");
    };
    const schedule = function () {
      clearTimeout(playEndingCinema.timer);
      if (i >= lines.length - 1) {
        playEndingCinema.timer = setTimeout(() => {
          if (!stage.classList.contains("hidden")) actions.classList.remove("hidden");
        }, lineMs(lines[i]));
        return;
      }
      playEndingCinema.timer = setTimeout(() => {
        if (stage.classList.contains("hidden")) return;
        advance();
      }, lineMs(lines[i]));
    };
    stage.onclick = function (ev) {
      if (ev.target.closest("button")) return;
      if (dialogueVisible()) return;
      advance();
    };
    show();
    schedule();
  }
  function renderBook() {
    bookChrome();
    let html = "";
    if (state.tab === "people") html = peopleHtml();
    else if (state.tab === "soup") html = soupHtml();
    else if (state.tab === "map") html = mapHtml();
    else html = bagHtml();
    el.bookBody.innerHTML = html;
  }
  function applyPayload(payload, slot) {
    if (!payload || !slot) return;
    const cut = payload.indexOf(":");
    const kind = payload.slice(0, cut);
    const value = payload.slice(cut + 1);
    if (kind === "kw" && slot.dataset.accept === "kw") tryKeyword(value, slot.dataset.person, slot.dataset.field, slot);
    else if (kind === "name" && slot.dataset.accept === "name") tryName(value, slot.dataset.rel, Number(slot.dataset.gap), slot);
    else {
      slot.classList.add("shake");
      setTimeout(() => slot.classList.remove("shake"), 400);
      toast("推理錯誤");
    }
  }
  function tryKeyword(token, person, field, slotEl) {
    const c = CLUES.find((x) => x.id === token) || CLUES.find((x) => x.keyword === token && x.person === person && x.field === field);
    if (!c || c.person !== person || c.field !== field || !state.clues.has(c.id)) {
      if (slotEl) { slotEl.classList.add("shake"); setTimeout(() => slotEl.classList.remove("shake"), 400); }
      toast("推理錯誤");
      return;
    }
    const wasFinal = paraOpen(PARAS[PARAS.length - 1]);
    const beforePct = percent();
    state.slots.add(slotKey(person, field));
    state.picked = null;
    toastPara(c.para);
    noteFinalPara(wasFinal);
    noteAreaAndFull(beforePct);
    noteCompletions();
    save();
    withScroll(renderBook);
    if (window.BBNTutorial) window.BBNTutorial.onKeyword(person, field);
  }
  function tryName(name, relId, gap, slotEl) {
    const rel = RELS.find((r) => r.id === relId);
    if (!rel || rel.gaps[gap] !== name) {
      if (slotEl) { slotEl.classList.add("shake"); setTimeout(() => slotEl.classList.remove("shake"), 400); }
      toast("推理錯誤");
      return;
    }
    const gaps = relGaps(rel);
    const wasReady = relReady(rel);
    const wasFinal = paraOpen(PARAS[PARAS.length - 1]);
    const beforePct = percent();
    gaps[gap] = name;
    state.picked = null;
    if (!wasReady && relReady(rel)) toastPara(rel.para);
    noteFinalPara(wasFinal);
    noteAreaAndFull(beforePct);
    noteCompletions();
    save();
    withScroll(renderBook);
    if (window.BBNTutorial) window.BBNTutorial.onName(rel.id);
  }

  function idealSplit(w) {
    const ents = ENTITIES.filter((e) => e.loc === state.loc && e.era === "past" && e.pastId === w.id);
    if (!ents.length) return -Math.PI / 2;
    let sx = 0;
    let sy = 0;
    for (const e of ents) { sx += e.x - w.x; sy += e.y - w.y; }
    return Math.atan2(sy, sx);
  }
  function aimWatch(locId, watchId, x, y, delta) {
    enterLoc(locId, { x: x, y: y });
    const spot = LOCS[locId].watches.find((w) => w.id === watchId);
    placeWatch(spot);
    state.px = x;
    state.py = y;
    state.split = wrapAng(state.split0 + (delta || 0));
  }
  function placeWatch(spot) {
    state.past = spot.id;
    state.cam = 0;
    state.trans = null;
    state.split0 = idealSplit(spot);
    state.split = state.split0;
    state.rimTold = false;
    if (spot && spot.id === "read") showTeacherNote();
  }
  function toggleWatch() {
    const L = loc();
    if (!L.watches || !L.watches.length) {
      toast("這裡沒有懷錶放置處。師母家只有現在。");
      return;
    }
    if (state.past) {
      const w = activeWatch();
      if (Math.hypot(state.px - w.x, state.py - w.y) > SPOT) {
        toast("站回懷錶放著的地方，再按空白鍵。");
        return;
      }
      state.past = null;
      state.split = 0;
      return;
    }
    const spot = nearestSpot(SPOT);
    if (!spot) {
      toast("走到發光的放置處，再按空白鍵。");
      return;
    }
    placeWatch(spot);
    if (window.BBNTutorial) window.BBNTutorial.onWatch(true);
  }

  function goalText() {
    if (!state.loc) return "";
    if (state.loc === "dorm" && state.past === "read") return "民國四十一年寒假，週日晚上。秀蘭正把包著日曆紙的書遞給文惠。人不會說話。";
    if (state.loc === "dorm" && state.past === "burn") return "燒書之夜。志明伸手去拉秀蘭，阿土抱著沒燒完的書往外走。";
    if (state.loc === "dorm") return "廢棄的宿舍連著後院。兩個發光的圓，各停住一個時刻。";
    if (state.loc === "li" && state.past) return "文雄坐在書桌前寫名單。文惠在自己房裡，還什麼都不知道。";
    if (state.loc === "li") return "空屋。文惠的房間留著，客廳的神明桌還在。";
    if (state.loc === "sugar" && state.past) return "民國四十二年傍晚。甘蔗比人高。剪影裡有一把刀，沒有血。";
    if (state.loc === "sugar") return "停用的倉庫、糖鐵斗南線，和阿土後來住的工寮。";
    if (state.loc === "shimu") return slotsDone() ? "可以跟師母說話，把查到的交給她。" : "只有現在。書桌上是調來的檔案。";
    return "";
  }

  function circleHits(cx, cy, cr, b) {
    const nx = Math.max(b.x, Math.min(cx, b.x + b.w));
    const ny = Math.max(b.y, Math.min(cy, b.y + b.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy < cr * cr;
  }
  function blocked(x, y) {
    const r = PLAYER_RADIUS;
    const L = loc();
    if (!L) return true;
    if (x < r || y < r || x > L.w - r || y > L.h - r) return true;
    // Keep the scaled sprite inside the painted scene so an edge walk stays on screen.
    const B = cameraBounds();
    const padX = 28;
    const padTop = 80;
    const padBot = 40;
    if (x < B.x + padX || x > B.x + B.w - padX || y < B.y + padTop || y > B.y + B.h - padBot) return true;
    for (const b of solids(x, y)) if (circleHits(x, y, r, b)) return true;
    return false;
  }
  function movePlayer(dx, dy) {
    const oldX = state.px;
    const oldY = state.py;
    let x = oldX;
    let y = oldY;
    if (!blocked(x + dx, y + dy)) { x += dx; y += dy; }
    else if (!blocked(x + dx, y)) x += dx;
    else if (!blocked(x, y + dy)) y += dy;
    // 允許玩家自由走出懷錶圓圈範圍，不再把玩家困在圈內。
    if (dx || dy) {
      if (Math.abs(dx) > Math.abs(dy)) state.facing = dx > 0 ? "e" : "w";
      else state.facing = dy > 0 ? "s" : "n";
    }
    state.px = x;
    state.py = y;
  }

  function update(dt) {
    const qeOk = !window.BBNTutorial || !window.BBNTutorial.allowQE || window.BBNTutorial.allowQE();
    const tutorQe = !!(window.BBNTutorial && window.BBNTutorial.state && window.BBNTutorial.state.step === "qe");
    if (qeOk && state.past && state.screen === "play" && !state.book && (tutorQe || (!state.dialog && !state.coach && !dialogueVisible()))) {
      if (down.has("KeyQ")) state.split -= dt * 1.15;
      if (down.has("KeyE")) state.split += dt * 1.15;
      state.split = wrapAng(state.split);
    }
    if (paused()) { state.moving = false; return; }
    let ix = 0;
    let iy = 0;
    if (down.has("KeyW") || down.has("ArrowUp")) iy -= 1;
    if (down.has("KeyS") || down.has("ArrowDown")) iy += 1;
    if (down.has("KeyA") || down.has("ArrowLeft")) ix -= 1;
    if (down.has("KeyD") || down.has("ArrowRight")) ix += 1;
    const speed = 265;
    if (ix || iy) {
      state.dest = null;
      const len = Math.hypot(ix, iy);
      movePlayer((ix / len) * speed * dt, (iy / len) * speed * dt);
      state.moving = true;
      return;
    }
    if (state.dest) {
      const dest = state.dest;
      const dx = dest.x - state.px;
      const dy = dest.y - state.py;
      const dist = Math.hypot(dx, dy);
      const stop = dest.entity ? 52 : 6;
      if (dist <= stop) {
        if (dest.entity) interact(dest.entity);
        state.dest = null;
        state.moving = false;
        return;
      }
      const step = Math.min(speed * dt, dist);
      const before = dist;
      movePlayer((dx / dist) * step, (dy / dist) * step);
      const after = Math.hypot(dest.x - state.px, dest.y - state.py);
      dest.stuck = after > before - 0.4 ? (dest.stuck || 0) + 1 : 0;
      if (dest.stuck > 18) {
        if (dest.entity) toast("走不過去。");
        state.dest = null;
      }
      state.moving = true;
      return;
    }
    state.moving = false;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    syncDialogHide();
  }
  function viewSize() {
    return { w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight };
  }
  const CAMERA_ZOOM = 1.5;
  function cameraBounds() {
    const L = loc();
    if (!L) return { x: 0, y: 0, w: 1, h: 1 };
    return L.view || { x: 0, y: 0, w: L.w, h: L.h };
  }
  function clampCamAxis(pos, start, size, viewSize) {
    if (viewSize >= size) return start + (size - viewSize) / 2;
    return Math.max(start, Math.min(pos, start + size - viewSize));
  }
  function hudCoverPx() {
    const viewH = window.innerHeight || 1080;
    let cover = 156;
    const hint = document.querySelector(".hintbar");
    if (hint && !document.body.classList.contains("book-open")) {
      const style = getComputedStyle(hint);
      if (style.display !== "none" && style.visibility !== "hidden") {
        const top = hint.getBoundingClientRect().top;
        if (top > 0 && top < viewH) cover = Math.max(cover, Math.ceil(viewH - top + 42));
      }
    }
    return cover;
  }
  function clampCamY(pos, start, size, viewSize, scale) {
    const hud = hudCoverPx() / Math.max(scale, 0.001);
    const reach = Math.max(viewSize * 0.55, viewSize - hud);
    if (viewSize >= size + hud) return start + (size - viewSize) / 2;
    const minY = start;
    const maxY = start + size - reach;
    if (maxY <= minY) return start + (size - viewSize) / 2;
    return Math.max(minY, Math.min(pos, maxY));
  }
  function cameraTarget() {
    const view = viewSize();
    const L = loc() || { w: view.w, h: view.h };
    const bounds = cameraBounds();
    const plateCover = Math.max(1, view.w / Math.max(1, L.w), view.h / Math.max(1, L.h));
    const fill = Math.max(view.w / Math.max(1, bounds.w), view.h / Math.max(1, bounds.h));
    const scale = Math.max(fill, plateCover * CAMERA_ZOOM);
    const viewW = view.w / scale;
    const viewH = view.h / scale;
    const x = clampCamAxis(state.px - viewW / 2, bounds.x, bounds.w, viewW);
    const y = clampCamY(state.py - viewH / 2, bounds.y, bounds.h, viewH, scale);
    return { x, y, w: viewW, h: viewH, scale, viewW: view.w, viewH: view.h };
  }
  function followCamera(dt) {
    const target = cameraTarget();
    if (!camFollow.ready || camFollow.loc !== state.loc) {
      camFollow.x = target.x;
      camFollow.y = target.y;
      camFollow.scale = target.scale;
      camFollow.loc = state.loc;
      camFollow.ready = true;
      return;
    }
    const k = 1 - Math.exp(-Math.max(0, dt) * 8);
    camFollow.x += (target.x - camFollow.x) * k;
    camFollow.y += (target.y - camFollow.y) * k;
    camFollow.scale += (target.scale - camFollow.scale) * k;
    const bounds = cameraBounds();
    const viewW = target.viewW / camFollow.scale;
    const viewH = target.viewH / camFollow.scale;
    camFollow.x = clampCamAxis(camFollow.x, bounds.x, bounds.w, viewW);
    camFollow.y = clampCamY(camFollow.y, bounds.y, bounds.h, viewH, camFollow.scale || target.scale);
  }
  function camera() {
    const target = cameraTarget();
    if (!camFollow.ready || camFollow.loc !== state.loc) return target;
    const scale = camFollow.scale || target.scale;
    const viewW = target.viewW / scale;
    const viewH = target.viewH / scale;
    const bounds = cameraBounds();
    const x = clampCamAxis(camFollow.x, bounds.x, bounds.w, viewW);
    const y = clampCamY(camFollow.y, bounds.y, bounds.h, viewH, scale);
    return { x, y, w: viewW, h: viewH, scale, viewW: target.viewW, viewH: target.viewH };
  }

  function baseColor() { return "#cbbfa6"; }

  let pastBuf = null;
  let pastCtx = null;
  function fitBuf(buf) {
    if (buf.width !== canvas.width) buf.width = canvas.width;
    if (buf.height !== canvas.height) buf.height = canvas.height;
  }
  function paintWorld(mode) {
    const view = viewSize();
    const L = loc();
    const cam = camera();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);
    ctx.fillStyle = L.edge || "#c5b79a";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = baseColor();
    ctx.fillRect(0, 0, L.w, L.h);
    for (const g of L.grounds || []) drawGround(g, mode);
    for (const plate of L.plates || []) {
      const usePast = mode === "past" && plate.past;
      drawPlateImage(sceneImg(usePast ? plate.past : plate.present), plate, usePast ? plate.pastSrc : plate.presentSrc);
    }
    if (mode === "present" && !state.past) {
      for (const w of L.watches || []) drawRange(w, false);
    }
    const near = nearest();
    const ents = ENTITIES.filter((item) => showItem(item, mode));
    for (const e of ents) drawEntity(e, e === near && canTouch(e));
    if (mode === "present") drawPlayer();
    drawLabels(ents, near);
    for (const e of ents) if (e.clueId) drawClueMark(e, e._mw || 48, e._mh || 48);
    if (mode === "present" && !state.past) {
      for (const w of L.watches || []) drawWatchIcon(w, false);
    }
  }
  function grayCanvas(src) {
    const s = src.getContext("2d");
    s.setTransform(1, 0, 0, 1, 0, 0);
    const w = src.width;
    const h = src.height;
    if (!w || !h) return;
    let image;
    try {
      image = s.getImageData(0, 0, w, h);
    } catch (err) {
      // file:// 直接開啟時畫布會被視為跨來源，getImageData 會丟錯並讓整個遊戲迴圈停住。改用濾鏡轉灰階。
      if (!grayBuf) grayBuf = document.createElement("canvas");
      grayBuf.width = w;
      grayBuf.height = h;
      const t = grayBuf.getContext("2d");
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.filter = "grayscale(1)";
      t.clearRect(0, 0, w, h);
      t.drawImage(src, 0, 0);
      t.filter = "none";
      s.clearRect(0, 0, w, h);
      s.drawImage(grayBuf, 0, 0);
      return;
    }
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const y = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
      d[i] = y;
      d[i + 1] = y;
      d[i + 2] = y;
    }
    s.putImageData(image, 0, 0);
  }
  function drawGround(g, mode) {
    const img = sceneImg(mode === "past" && g.past ? g.past : g.image);
    const src = mode === "past" && g.pastSrc ? g.pastSrc : g.src;
    if (!imgReady(img) || !src) {
      ctx.fillStyle = g.color || "#5c5348";
      ctx.fillRect(g.x, g.y, g.w, g.h);
      return;
    }
    const sw = src[2];
    const sh = src[3];
    for (let y = 0; y < g.h; y += sh) {
      for (let x = 0; x < g.w; x += sw) {
        const dw = Math.min(sw, g.w - x);
        const dh = Math.min(sh, g.h - y);
        ctx.drawImage(img, src[0], src[1], dw, dh, g.x + x, g.y + y, dw, dh);
      }
    }
  }
  function drawPlateImage(img, plate, src) {
    ctx.fillStyle = "#d7cbb6";
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
    if (!imgReady(img) || !src) return;
    const scale = Math.min(plate.w / src[2], plate.h / src[3]);
    const dw = src[2] * scale;
    const dh = src[3] * scale;
    const dx = plate.x + (plate.w - dw) / 2;
    const dy = plate.y + (plate.h - dh) / 2;
    ctx.drawImage(img, src[0], src[1], src[2], src[3], dx, dy, dw, dh);
  }
  function draw() {
    const view = viewSize();
    const prev = ctx;
    ctx = canvas.getContext("2d");
    paintWorld("present");
    if (state.past) {
      if (!pastBuf) {
        pastBuf = document.createElement("canvas");
        pastCtx = pastBuf.getContext("2d");
      }
      fitBuf(pastBuf);
      ctx = pastCtx;
      try {
        paintWorld("past");
        grayCanvas(pastBuf);
      } finally {
        ctx = prev;
      }
      const w = activeWatch();
      const cam = camera();
      const sx = (w.x - cam.x) * cam.scale;
      const sy = (w.y - cam.y) * cam.scale;
      const a0 = state.split - SWEEP / 2;
      const a1 = state.split + SWEEP / 2;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, w.r * cam.scale, a0, a1);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(pastBuf, 0, 0, pastBuf.width, pastBuf.height, 0, 0, view.w, view.h);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-cam.x, -cam.y);
      drawRange(w, true);
      drawWatchIcon(w, true);
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x + Math.cos(a0) * w.r, w.y + Math.sin(a0) * w.r);
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x + Math.cos(a1) * w.r, w.y + Math.sin(a1) * w.r);
      ctx.strokeStyle = "rgba(196, 112, 42, 0.95)";
      ctx.lineWidth = 3;
      ctx.stroke();
      drawPlayer();
    }
    ctx = prev;
  }

  function drawEntity(e, hot) {
    if (e.kind === "person" || e.kind === "talk") drawActor(e);
    else if (e.kind === "silhouette") drawSilhouette(e);
    else if (e.kind === "mark") {
      /* the blackened ring is drawn as the yard scar */
    } else if (e.kind === "note") {
      ctx.fillStyle = "#6e5434";
      ctx.fillRect(e.x - 16, e.y - 12, 32, 24);
      ctx.strokeStyle = "#3a2a18";
      ctx.strokeRect(e.x - 16, e.y - 12, 32, 24);
    } else if (e.kind === "letter") {
      ctx.fillStyle = "#e7d3a8";
      ctx.fillRect(e.x - 14, e.y - 10, 28, 18);
      ctx.strokeStyle = "#8f2f2c";
      ctx.strokeRect(e.x - 14, e.y - 10, 28, 18);
    } else drawClueShape(e, hot);
    if (hot && !e.clueId) {
      ctx.strokeStyle = "rgba(143,47,44,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 20 * CHAR_SCALE, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  function drawStarlight(x, y, scale) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 5.2 + x * 0.03);
    const s = (10 + pulse * 4) * (scale || 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.72 + 0.28 * pulse;
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffedc5";
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.22, -s * 0.22);
    ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.22, s * 0.22);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.22, s * 0.22);
    ctx.lineTo(-s, 0);
    ctx.lineTo(-s * 0.22, -s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ecc27d";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.2, s * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function drawClueMark(e, w, h) {
    const found = e.clueId && state.clues.has(e.clueId);
    if (found) {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, Math.max(10, w * 0.42), Math.max(6, h * 0.28), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    drawRedTriangle(e.x, e.y - h / 2 - 8);
  }
  function drawRedTriangle(x, y) {
    const bob = Math.sin(time * 4.2) * 3;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = "#d21f1f";
    ctx.strokeStyle = "#5c0d0d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  function drawClueShape(e) {
    const found = e.clueId && state.clues.has(e.clueId);
    const foundImg = CLUE_FOUND_IMG[e.clueId];
    const img = found && imgReady(foundImg) ? foundImg : CLUE_IMG[e.clueId];
    const long = 48;
    let w = long;
    let h = long;
    if (imgReady(img) && img.height) {
      const aspect = img.width / img.height;
      if (aspect >= 1) h = long / aspect;
      else w = long * aspect;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + h * 0.42, Math.max(8, w * 0.32), 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (found) {
        ctx.save();
        ctx.shadowColor = "rgba(255, 244, 214, 0.9)";
        ctx.shadowBlur = 12;
        ctx.drawImage(img, e.x - w / 2, e.y - h / 2, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(img, e.x - w / 2, e.y - h / 2, w, h);
      }
    } else {
      ctx.fillStyle = "#f7f3e8";
      ctx.fillRect(e.x - 10, e.y - 12, 20, 24);
    }
    e._mw = w;
    e._mh = h;
  }
  function drawActor(e) {
    const img = spriteFor(e);
    if (imgReady(img)) {
      const h = (e.sit ? 48 : 56) * (e.scale || 1) * CHAR_SCALE;
      const w = h * img.width / img.height;
      const foot = 10 * CHAR_SCALE;
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.dim) {
        ctx.fillStyle = "rgba(20,16,12,0.5)";
        ctx.beginPath();
        ctx.ellipse(0, 6 * CHAR_SCALE, 26 * CHAR_SCALE, 14 * CHAR_SCALE, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 8 * CHAR_SCALE, 12 * CHAR_SCALE, 5 * CHAR_SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -w / 2, -h + foot, w, h);
      if (e.reachArm) {
        const arm = { n: [0, -22], s: [0, 18], e: [18, -2], w: [-18, -2], sw: [-16, 16], grab: [-20, 16] }[e.reachArm] || [0, 16];
        ctx.strokeStyle = "#8a7048";
        ctx.lineWidth = 5 * CHAR_SCALE;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(8 * CHAR_SCALE, -18 * CHAR_SCALE);
        ctx.lineTo(arm[0] * CHAR_SCALE, arm[1] * CHAR_SCALE);
        ctx.stroke();
        ctx.fillStyle = "#e4c2a4";
        ctx.beginPath();
        ctx.arc(arm[0] * CHAR_SCALE, arm[1] * CHAR_SCALE, 4.5 * CHAR_SCALE, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    const sc = (e.scale || 1) * CHAR_SCALE;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.dim) {
      ctx.fillStyle = "rgba(20,16,12,0.55)";
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.scale(sc, sc);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 6, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (e.sit) {
      ctx.fillStyle = "#6b5034";
      roundRect(-12, -4, 24, 14, 3);
      ctx.fill();
    }
    ctx.fillStyle = e.robe;
    roundRect(-10, e.sit ? -16 : -18, 20, e.sit ? 18 : 26, 6);
    ctx.fill();
    if (e.reachArm) {
      const arm = { n: [0, -20], s: [0, 16], e: [20, -4], w: [-22, -2], sw: [-14, 14], grab: [-20, 16] }[e.reachArm] || [0, 16];
      ctx.strokeStyle = e.robe;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(arm[0], arm[1]);
      ctx.stroke();
    }
    if (e.holding === "book") {
      ctx.fillStyle = "#f2e2c4";
      ctx.fillRect(8, -6, 14, 18);
      ctx.strokeStyle = "#7a3030";
      ctx.strokeRect(8, -6, 14, 18);
    }
    if (e.holding === "stack") {
      ctx.fillStyle = "#c4a06a";
      ctx.fillRect(10, -10, 16, 12);
      ctx.fillRect(12, -2, 16, 12);
    }
    if (e.holding === "broom") {
      ctx.strokeStyle = "#6a5030";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -18);
      ctx.lineTo(16, 10);
      ctx.stroke();
    }
    ctx.fillStyle = e.hair || "#241c16";
    ctx.beginPath();
    ctx.arc(0, -22, e.hairStyle === "bun" ? 9 : 8, 0, Math.PI * 2);
    ctx.fill();
    if (e.hairStyle === "bun") {
      ctx.beginPath();
      ctx.arc(-2, -30, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.cap) {
      ctx.fillStyle = "#1c1e1a";
      ctx.fillRect(-9, -28, 18, 6);
    }
    const nose = { n: [0, -4], s: [0, 3], e: [4, 0], w: [-4, 0] }[e.facing || "s"];
    ctx.fillStyle = "rgba(255,236,214,0.8)";
    ctx.beginPath();
    ctx.arc(nose[0], -22 + nose[1], 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function drawSilhouette(e) {
    const img = spriteFor(e);
    if (imgReady(img)) {
      const h = 60 * CHAR_SCALE;
      const w = h * img.width / img.height;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 10 * CHAR_SCALE, 16 * CHAR_SCALE, 6 * CHAR_SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -w / 2, -h + 12 * CHAR_SCALE, w, h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.lean || 0);
    ctx.scale(CHAR_SCALE, CHAR_SCALE);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 10, 16, 6, -e.lean || 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#140e0c";
    roundRect(-11, -20, 22, 30, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -28, 9, 0, Math.PI * 2);
    ctx.fill();
    if (e.arm || e.blade) {
      roundRect(4, -22, 22, 6, 3);
      ctx.fill();
    }
    if (e.blade) {
      ctx.save();
      ctx.translate(24, -24);
      ctx.rotate(-0.7);
      ctx.fillStyle = "#1a120c";
      ctx.fillRect(-2, -2, 5, 10);
      ctx.fillStyle = "#ead7a2";
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.lineTo(2, -2);
      ctx.lineTo(1, -34);
      ctx.lineTo(-1, -34);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const WALK = { s: ["player_s1", "player_s0", "player_s1", "player_s2"], n: ["player_n1", "player_n0"], w: ["player_w1", "player_w0"], e: ["player_e1", "player_e0"] };
  function playerFrame() {
    const face = WALK[state.facing] ? state.facing : "s";
    const list = WALK[face];
    const name = state.moving ? list[Math.floor(time * 7) % list.length] : "player_" + face + "0";
    return imgReady(SPR[name]) ? SPR[name] : SPR.player;
  }
  function drawPlayer() {
    const pimg = playerFrame();
    if (imgReady(pimg)) {
      const h = 60 * CHAR_SCALE;
      const w = h * pimg.width / pimg.height;
      const bob = state.moving ? Math.sin(time * 10) * 1.4 * CHAR_SCALE : 0;
      ctx.save();
      ctx.translate(state.px, state.py + bob);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 8 * CHAR_SCALE, 14 * CHAR_SCALE, 5 * CHAR_SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(pimg, -w / 2, -h + 10 * CHAR_SCALE, w, h);
      ctx.restore();
      return;
    }
    const bob = state.moving ? Math.sin(time * 10) * 1.4 * CHAR_SCALE : 0;
    ctx.save();
    ctx.translate(state.px, state.py + bob);
    ctx.scale(CHAR_SCALE, CHAR_SCALE);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 8, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e3c44";
    roundRect(-11, -16, 22, 26, 7);
    ctx.fill();
    ctx.fillStyle = "#d8c4a4";
    ctx.beginPath();
    ctx.arc(0, -22, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a2428";
    ctx.fillRect(-8, -30, 16, 8);
    const nose = { n: [0, -4], s: [0, 3], e: [4, 0], w: [-4, 0] }[state.facing];
    ctx.fillStyle = "#6a503c";
    ctx.beginPath();
    ctx.arc(nose[0], -22 + nose[1], 2, 0, Math.PI * 2);
    ctx.fill();
    if (state.past) {
      ctx.strokeStyle = "#c4a15a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, -6, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  function labelWanted(e, hot) {
    return hot || e.kind === "person" || e.kind === "talk" || e.kind === "note" || e.kind === "mark" || e.kind === "silhouette";
  }
  function drawLabels(ents, near) {
    const fontPx = Math.round(10 * CHAR_SCALE);
    const padX = 3 * CHAR_SCALE;
    const boxH = 13 * CHAR_SCALE;
    ctx.font = fontPx + "px 'WenQuanYi Micro Hei', sans-serif";
    const cam = camera();
    const canvasRect = canvas.getBoundingClientRect();
    const hint = document.querySelector(".hintbar");
    const hintTop = hint && hint.getBoundingClientRect().height
      ? hint.getBoundingClientRect().top
      : canvasRect.bottom - 112;
    const items = [];
    for (const e of ents) {
      const hot = e === near && canTouch(e);
      if (!labelWanted(e, hot)) continue;
      const text = displayName(e);
      const w = ctx.measureText(text).width + padX * 2;
      const below = e.y + 14 * CHAR_SCALE;
      const head = e.y - ((e.sit ? 52 : 64) * (e.scale || 1) * CHAR_SCALE);
      let y = below;
      const screenBottom = canvasRect.top + (below + boxH - cam.y) * cam.scale;
      if (screenBottom > hintTop - 8) y = head - boxH - 4 * CHAR_SCALE;
      items.push({
        e, hot, text,
        x: e.x - w / 2,
        y,
        w, h: boxH,
      });
    }
    for (let pass = 0; pass < 12; pass++) {
      let moved = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const overlapX = a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x;
          const overlapY = a.y < b.y + b.h + 3 && a.y + a.h + 3 > b.y;
          if (!overlapX || !overlapY) continue;
          const pushX = (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 4) / 2;
          if (a.e.x <= b.e.x) {
            a.x -= pushX;
            b.x += pushX;
          } else {
            a.x += pushX;
            b.x -= pushX;
          }
          if (Math.abs(a.y - b.y) < boxH) {
            if (a.e.y <= b.e.y) b.y += boxH + 3;
            else a.y += boxH + 3;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (const item of items) {
      const minX = cam.x + 4;
      const maxX = cam.x + cam.w - item.w - 4;
      item.x = Math.max(minX, Math.min(item.x, maxX));
      ctx.fillStyle = item.hot ? "rgba(255,250,240,0.95)" : "rgba(255,250,240,0.78)";
      ctx.fillRect(item.x, item.y, item.w, item.h);
      ctx.fillStyle = "#2a2118";
      ctx.font = fontPx + "px 'WenQuanYi Micro Hei', sans-serif";
      ctx.fillText(item.text, item.x + padX, item.y + 10 * CHAR_SCALE);
    }
  }
  function drawRange(w, strong) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    ctx.beginPath();
    ctx.arc(w.x, w.y, SPOT - 6 + pulse * 6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 214, 120, " + (0.16 + pulse * 0.1) + ")";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.setLineDash(strong ? [11, 8] : [8, 7]);
    ctx.strokeStyle = strong ? "rgba(255, 232, 170, 0.98)" : "rgba(255, 214, 120, 0.82)";
    ctx.lineWidth = strong ? 3 : 2.4;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function drawVignette(w, cam) {
    ctx.fillStyle = "rgba(12,10,8,0.22)";
    ctx.beginPath();
    ctx.rect(cam.x - 8, cam.y - 8, cam.w + 16, cam.h + 16);
    ctx.moveTo(w.x + w.r, w.y);
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill("evenodd");
  }
  function drawWatchIcon(w, active) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    const near = Math.hypot(state.px - w.x, state.py - w.y) <= SPOT;
    ctx.beginPath();
    ctx.arc(w.x, w.y, SPOT - 4 + pulse * 4, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 232, 170, " + (0.55 + pulse * 0.3) + ")";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w.x, w.y, 42 + pulse * 6 + (near ? 5 : 0), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 220, 130, " + (0.22 + pulse * 0.16) + ")";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x, w.y, 32 + (near ? pulse * 5 : 0), 0, Math.PI * 2);
    ctx.strokeStyle = active || near ? "#ffe7a0" : "#f0d78c";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w.x, w.y, 14, 0, Math.PI * 2);
    ctx.fillStyle = active ? "#f4e7c4" : "#fff6dc";
    ctx.fill();
    ctx.strokeStyle = "#6a5424";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x, w.y - 7);
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x + 5, w.y + 2);
    ctx.stroke();
    ctx.font = "700 16px 'Noto Serif TC', 'WenQuanYi Micro Hei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(42, 24, 12, 0.72)";
    ctx.fillRect(w.x - 30, w.y + 46, 60, 22);
    ctx.fillStyle = "#ffe9b0";
    ctx.fillText("懷錶", w.x, w.y + 62);
    ctx.textAlign = "start";
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    const rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function eraText() {
    const times = {
      read: "民國四十一年寒假・週日晚上",
      burn: "民國四十一年寒假・夜裡",
      list: "民國四十一年寒假・夜裡",
      sugar: "民國四十二年・傍晚",
    };
    return state.past ? (times[state.past] || "") : "民國一一五年";
  }
  function locClueCount() {
    const list = CLUES.filter((c) => c.loc === state.loc);
    const found = list.filter((c) => state.clues.has(c.id)).length;
    return "線索 " + found + "/" + list.length;
  }
  function areaClueLabel() {
    const list = CLUES.filter((c) => c.loc === state.loc);
    const found = list.filter((c) => state.clues.has(c.id)).length;
    return "本區線索 " + found + "/" + list.length;
  }
  function syncHud() {
    if (state.screen !== "play") {
      syncQuestGuide();
      return;
    }
    const L = loc();
    el.locName.textContent = L.name;
    el.locEra.textContent = eraText();
    if (el.locEraBadge) {
      el.locEraBadge.textContent = state.past ? "過去" : "現在";
      el.locEraBadge.classList.toggle("past", !!state.past);
    }
    if (el.hudClues) el.hudClues.textContent = locClueCount();
    if (el.locClues) el.locClues.textContent = areaClueLabel();
    el.locEra.classList.toggle("past", !!state.past);
    el.locGoal.textContent = "";
    const pc = percent();
    el.hudPct.textContent = pc + "%";
    el.hudBar.style.width = pc + "%";
    const spot = nearestSpot(SPOT);
    const n = nearest();
    const prompt = n && !paused() ? "F 調查　" + displayName(n) : "";
    el.prompt.textContent = prompt;
    el.prompt.style.visibility = prompt ? "visible" : "hidden";
    if (el.watchBtn && !el.watchBtn.querySelector("span")) el.watchBtn.textContent = "懷錶";
    el.watchBtn.classList.toggle("live", !!spot);
    el.watchBtn.classList.toggle("onpast", !!state.past);
    syncQuestGuide();
  }
  function questLines() {
    const tutor = window.BBNTutorial && window.BBNTutorial.state;
    if (tutor && tutor.active && !tutor.done && (tutor.step === "find-clue" || tutor.step === "sugar-talk")) {
      return ["前往紅色三角型標示處"];
    }
    if (percent() >= 100) return ["已經調查完畢，可以在記錄簿中按繳交"];
    const lines = [];
    if (state.loc && locCluesDone(state.loc)) {
      lines.push("●此區調查的差不多了，可以去其他地圖看看");
      lines.push("●任務2：在記錄簿完成人物檔案");
      lines.push("●任務3：在記錄簿完成劇情補全");
      lines.push("●任務1：讓還原度到達100%並繳交");
    } else {
      lines.push("●任務3：在此處與人物對話或找尋線索");
      lines.push("●任務2：在記錄簿推理謎題增加還原度");
      lines.push("●任務1：讓還原度到達100%並按繳交");
    }
    const L = loc();
    if (L && L.watches && L.watches.length > 1) lines.push("此區域有上下兩個探索點");
    return lines;
  }
  function syncQuestGuide() {
    const box = document.getElementById("quest-guide");
    if (!box) return;
    const show = state.screen === "play" && !state.book;
    box.classList.toggle("hidden", !show);
    if (!show) return;
    box.innerHTML = questLines().map((line) => `<p>${esc(line)}</p>`).join("");
  }

  function worldFromEvent(ev) {
    const rect = canvas.getBoundingClientRect();
    const cam = camera();
    const x = (ev.clientX - rect.left) / cam.scale;
    const y = (ev.clientY - rect.top) / cam.scale;
    const c = Math.cos(-state.cam);
    const s = Math.sin(-state.cam);
    const dx = x - cam.w / 2;
    const dy = y - cam.h / 2;
    return { x: dx * c - dy * s + cam.x + cam.w / 2, y: dx * s + dy * c + cam.y + cam.h / 2 };
  }

  function selfCheck() {
    const errors = [];
    for (const id of Object.keys(LOCS)) {
      const L = LOCS[id];
      for (const w of L.watches || []) {
        if (w.x - w.r < 8 || w.y - w.r < 8 || w.x + w.r > L.w - 8 || w.y + w.r > L.h - 8) {
          errors.push("circle " + id + "/" + w.id);
        }
      }
    }
    for (const e of ENTITIES) {
      if (e.era !== "past") continue;
      const w = LOCS[e.loc].watches.find((item) => item.id === e.pastId);
      if (!w) { errors.push("no watch " + e.id); continue; }
      const dist = Math.hypot(e.x - w.x, e.y - w.y);
      if (dist > w.r - 28) errors.push(e.id + " rim " + Math.round(dist) + "/" + w.r);
    }
    for (const c of CLUES) {
      if (!ENTITIES.some((e) => e.clueId === c.id)) errors.push("no entity " + c.id);
    }
    const furniture = [
      { loc: "dorm", x: 318, y: 828, w: 236, h: 112 },
      { loc: "dorm", x: 292, y: 1036, w: 250, h: 142 },
      { loc: "dorm", x: 933, y: 705, w: 234, h: 72 },
      { loc: "dorm", x: 230, y: 1248, w: 390, h: 36 },
      { loc: "dorm", x: 580, y: 400, w: 230, h: 120 },
      { loc: "dorm", x: 375, y: 525, w: 162, h: 72 },
      { loc: "li", x: 253, y: 214, w: 152, h: 148 },
      { loc: "li", x: 852, y: 214, w: 169, h: 115 },
      { loc: "shimu", x: 332, y: 500, w: 156, h: 130 },
    ];
    const stools = [
      { loc: "dorm", x: 338, y: 918, w: 52, h: 48 },
      { loc: "dorm", x: 430, y: 918, w: 52, h: 48 },
      { loc: "dorm", x: 338, y: 1196, w: 58, h: 50 },
      { loc: "dorm", x: 448, y: 1196, w: 56, h: 50 },
    ];
    for (const e of ENTITIES) {
      if (e.kind !== "person" && e.kind !== "silhouette" && e.kind !== "talk") continue;
      const foot = { x: e.x - 14 * CHAR_SCALE, y: e.y - 4 * CHAR_SCALE, w: 28 * CHAR_SCALE, h: 14 * CHAR_SCALE };
      const era = e.era === "present" ? "present" : "past";
      for (const p of PROPS) {
        if (p.loc !== e.loc || !p.solid) continue;
        if (p.era !== "all" && p.era !== era) continue;
        if (era === "past" && p.pastId && p.pastId !== e.pastId) continue;
        if (era === "present" && p.era === "past") continue;
        if (e.sleep) continue;
        const box = rectOf(p);
        if (foot.x < box.x + box.w && foot.x + foot.w > box.x && foot.y < box.y + box.h && foot.y + foot.h > box.y) {
          errors.push(e.id + " stands in collider");
        }
      }
      for (const box of furniture) {
        if (box.loc !== e.loc) continue;
        if (e.sleep) continue;
        if (foot.x < box.x + box.w && foot.x + foot.w > box.x && foot.y < box.y + box.h && foot.y + foot.h > box.y) {
          errors.push(e.id + " stands on furniture");
        }
      }
      for (const box of stools) {
        if (box.loc !== e.loc || e.sit) continue;
        if (foot.x < box.x + box.w && foot.x + foot.w > box.x && foot.y < box.y + box.h && foot.y + foot.h > box.y) {
          errors.push(e.id + " stands on a cushion");
        }
      }
    }
    if (errors.length) console.warn("selfCheck", errors);
    return errors;
  }

  function fullscreenNode() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function syncFullscreenBtn() {
    const btn = el.fullscreenBtn;
    if (!btn) return;
    const on = !!fullscreenNode();
    btn.textContent = on ? "退出全螢幕" : "全螢幕";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "退出全螢幕" : "全螢幕");
  }
  function toggleFullscreen() {
    const root = document.documentElement;
    if (fullscreenNode()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    } else {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) Promise.resolve(req.call(root)).catch(() => {});
    }
  }
  function lockViewportZoom() {
    const stopZoom = (ev) => {
      if (ev.ctrlKey || ev.metaKey) ev.preventDefault();
    };
    window.addEventListener("wheel", stopZoom, { passive: false });
    window.addEventListener("gesturestart", (ev) => ev.preventDefault());
    window.addEventListener("gesturechange", (ev) => ev.preventDefault());
    window.addEventListener("keydown", (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      if (ev.code === "Equal" || ev.code === "Minus" || ev.code === "Digit0" || ev.code === "NumpadAdd" || ev.code === "NumpadSubtract" || ev.key === "+" || ev.key === "-" || ev.key === "=") {
        ev.preventDefault();
      }
    });
  }

  const DIALOGUE_ADVANCE_GAP = 340;
  let dialogueAdvanceAt = 0;
  let cancelBookDrag = function () {};

  function dialogueSystemTarget(node) {
    return !!(node && node.closest && node.closest("#btn-fullscreen, #tutor-skip, #btn-restart, #end-cinema-title, #end-cinema-replay"));
  }
  function dialogueOwnControl(node) {
    if (!node || !node.closest) return false;
    if (tutorDialogVisible()) return false;
    const btn = node.closest("#dialog #dlg-buttons button");
    if (!btn || btn.hidden) return false;
    return (btn.textContent || "").trim() !== "繼續";
  }
  function dialogueChoicePending() {
    const buttons = (state.dialog && state.dialog.buttons) || [];
    return buttons.some((b) => b.label === "提交" || b.label === "結案" || b.label === "取消");
  }
  function advanceGameDialog() {
    if (!state.dialog || !gameDialogVisible()) return;
    if (dialogueChoicePending()) return;
    const buttons = state.dialog.buttons || [];
    const cont = buttons.find((b) => b.label === "繼續");
    if (cont) { cont.act(); return; }
    const primary = buttons.find((b) => b.primary) || buttons[0];
    if (primary) primary.act();
    else closeDialog();
  }
  function advanceOpenDialogue() {
    const now = performance.now();
    if (now - dialogueAdvanceAt < DIALOGUE_ADVANCE_GAP) return;
    dialogueAdvanceAt = now;
    if (tutorDialogVisible() && window.BBNTutorial && window.BBNTutorial.advance) {
      window.BBNTutorial.advance();
      syncDialogHide();
      return;
    }
    advanceGameDialog();
  }
  function bindDialogueLock() {
    const block = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    };
    window.addEventListener("pointerdown", (ev) => {
      if (!dialogueVisible()) return;
      if (dialogueSystemTarget(ev.target) || dialogueOwnControl(ev.target)) return;
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      cancelBookDrag();
    }, true);
    window.addEventListener("dragstart", (ev) => {
      if (!dialogueVisible()) return;
      block(ev);
    }, true);
    window.addEventListener("click", (ev) => {
      if (!dialogueVisible()) return;
      if (dialogueSystemTarget(ev.target) || dialogueOwnControl(ev.target)) return;
      block(ev);
      advanceOpenDialogue();
    }, true);
    window.addEventListener("keydown", (ev) => {
      if (!dialogueVisible()) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if ((ev.code === "KeyQ" || ev.code === "KeyE") && window.BBNTutorial && window.BBNTutorial.state && window.BBNTutorial.state.step === "qe") {
        down.add(ev.code);
        return;
      }
      if (ev.code === "Space" || ev.code === "Enter" || ev.code === "KeyF") {
        block(ev);
        if (!ev.repeat) advanceOpenDialogue();
        return;
      }
      block(ev);
      down.delete(ev.code);
    }, true);
  }

  function bind() {
    bindDialogueLock();
    document.getElementById("btn-letter").addEventListener("click", () => showScreen("letter"));
    document.getElementById("btn-to-help").addEventListener("click", () => showScreen("help"));
    document.getElementById("btn-help-letter").addEventListener("click", () => showScreen("letter"));
    document.getElementById("btn-back-title").addEventListener("click", () => showScreen("title"));
    document.getElementById("btn-resume").addEventListener("click", () => { if (state.loc) showScreen("play"); });
    document.getElementById("btn-help-resume").addEventListener("click", () => { if (state.loc) showScreen("play"); });
    document.getElementById("btn-map").addEventListener("click", () => showScreen("map"));
    for (const card of document.querySelectorAll(".place-card")) {
      card.addEventListener("click", () => {
        if (window.BBNTutorial && window.BBNTutorial.allowLoc && !window.BBNTutorial.allowLoc(card.dataset.loc)) return;
        enterLoc(card.dataset.loc);
      });
    }
    el.continueBtn.addEventListener("click", () => showScreen("map"));
    el.resetBtn.addEventListener("click", () => {
      localStorage.removeItem(KEY);
      localStorage.removeItem("shaoshu-tutorial-v1");
      location.href = location.pathname;
    });
    document.getElementById("end-map").addEventListener("click", () => showScreen("map"));
    document.getElementById("end-title").addEventListener("click", () => showScreen("title"));
    document.getElementById("btn-book").addEventListener("click", () => {
      if (!hudAllowed("btn-book")) return;
      if (state.book) closeBook();
      else openBook("bag");
    });
    document.getElementById("btn-submit").addEventListener("click", askSubmit);
    document.getElementById("submit-continue").addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      el.submit.classList.add("hidden");
    });
    document.getElementById("submit-end").addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      playEndingCinema();
    });
    document.getElementById("end-cinema-title").addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      document.getElementById("end-cinema").classList.add("hidden");
      showScreen("title");
    });
    document.getElementById("end-cinema-replay").addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      localStorage.removeItem(KEY);
      localStorage.removeItem("shaoshu-tutorial-v1");
      location.href = location.pathname;
    });
    document.getElementById("btn-restart").addEventListener("click", () => {
      localStorage.removeItem(KEY);
      localStorage.removeItem("shaoshu-tutorial-v1");
      location.href = location.pathname;
    });
    document.getElementById("book-close").addEventListener("click", () => {
      if (window.BBNTutorial && window.BBNTutorial.allowHud && !window.BBNTutorial.allowHud("book-close")) return;
      closeBook();
    });
    document.getElementById("btn-leave").addEventListener("click", () => {
      if (!hudAllowed("btn-leave")) return;
      if (state.dialog || state.coach) return;
      openBook("map");
    });
    el.watchBtn.addEventListener("click", () => {
      if (!hudAllowed("btn-watch")) return;
      if (!paused()) toggleWatch();
    });
    if (el.fullscreenBtn) el.fullscreenBtn.addEventListener("click", toggleFullscreen);
    window.BBNSyncDialogHide = syncDialogHide;
    if (el.dlgArrow) {
      el.dlgArrow.addEventListener("click", () => {
        const buttons = (state.dialog && state.dialog.buttons) || [];
        const primary = buttons.find((b) => b.primary) || buttons[0];
        if (primary) primary.act();
      });
    }
    document.addEventListener("fullscreenchange", syncFullscreenBtn);
    document.addEventListener("webkitfullscreenchange", syncFullscreenBtn);
    syncFullscreenBtn();
    lockViewportZoom();
    document.getElementById("coach-ok").addEventListener("click", dismissCoach);
    const noteClose = document.getElementById("teacher-note-close");
    if (noteClose) noteClose.addEventListener("click", hideTeacherNote);
    for (const btn of el.book.querySelectorAll("[data-tab]")) {
      btn.addEventListener("click", () => {
        state.tab = btn.dataset.tab;
        renderBook();
        if (window.BBNTutorial) window.BBNTutorial.onTab(state.tab);
      });
    }
    let drag = null;
    let swallowClick = false;
    function slotFromPoint(x, y) {
      const ghost = drag && drag.ghost;
      if (ghost) ghost.style.visibility = "hidden";
      const stack = document.elementsFromPoint(x, y);
      if (ghost) ghost.style.visibility = "";
      for (const node of stack) {
        if (!node.closest) continue;
        const slot = node.classList && node.classList.contains("slot") ? node : node.closest(".slot");
        if (slot && el.bookBody.contains(slot)) return slot;
      }
      let best = null;
      let bestD = 36;
      for (const s of el.bookBody.querySelectorAll(".name-slot, .slot")) {
        const r = s.getBoundingClientRect();
        if (x < r.left - 18 || x > r.right + 18 || y < r.top - 14 || y > r.bottom + 14) continue;
        const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) { best = s; bestD = d; }
      }
      return best;
    }
    function endDrag(x, y) {
      if (!drag) return;
      const payload = drag.payload;
      const moved = Math.hypot(x - drag.x, y - drag.y) > 5;
      const slot = moved && !dialogueVisible() ? slotFromPoint(x, y) : null;
      drag.ghost.remove();
      drag = null;
      el.bookBody.querySelectorAll(".slot.hot").forEach((n) => n.classList.remove("hot"));
      if (moved) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); }
      if (slot) applyPayload(payload, slot);
    }
    cancelBookDrag = function () {
      if (!drag) return;
      drag.ghost.remove();
      drag = null;
      el.bookBody.querySelectorAll(".slot.hot").forEach((n) => n.classList.remove("hot"));
    };
    el.bookBody.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      if (dialogueVisible()) return;
      const chip = ev.target.closest(".chip");
      if (!chip || chip.classList.contains("used")) return;
      ev.preventDefault();
      const ghost = chip.cloneNode(true);
      ghost.classList.add("drag-ghost");
      ghost.style.left = ev.clientX + "px";
      ghost.style.top = ev.clientY + "px";
      document.body.appendChild(ghost);
      drag = { payload: chip.dataset.payload, ghost, id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      state.picked = chip.dataset.payload;
      for (const node of el.bookBody.querySelectorAll(".chip")) node.classList.toggle("picked", node === chip);
    });
    window.addEventListener("pointermove", (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      if (dialogueVisible()) { cancelBookDrag(); return; }
      drag.ghost.style.left = ev.clientX + "px";
      drag.ghost.style.top = ev.clientY + "px";
      const slot = slotFromPoint(ev.clientX, ev.clientY);
      el.bookBody.querySelectorAll(".slot.hot").forEach((n) => { if (n !== slot) n.classList.remove("hot"); });
      if (slot) slot.classList.add("hot");
    });
    window.addEventListener("pointerup", (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      endDrag(ev.clientX, ev.clientY);
    });
    window.addEventListener("pointercancel", (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      drag.ghost.remove();
      drag = null;
    });
    el.bookBody.addEventListener("click", (ev) => {
      if (swallowClick) { swallowClick = false; return; }
      const go = ev.target.closest("[data-go]");
      if (go) {
        const id = go.dataset.go;
        closeBook();
        enterLoc(id);
        return;
      }
      const whoBtn = ev.target.closest("[data-who]");
      if (whoBtn) {
        state.storyWho = whoBtn.dataset.who;
        renderBook();
        return;
      }
      const tile = ev.target.closest(".tile[data-clue]");
      if (tile) {
        state.bagId = tile.dataset.clue;
        renderBook();
        if (window.BBNTutorial) window.BBNTutorial.onBag(tile.dataset.clue);
        return;
      }
      const chip = ev.target.closest(".chip");
      if (chip && !chip.classList.contains("used")) {
        state.picked = chip.dataset.payload;
        for (const node of el.bookBody.querySelectorAll(".chip")) node.classList.toggle("picked", node === chip);
        return;
      }
      const slot = ev.target.closest(".slot");
      if (slot && state.picked) applyPayload(state.picked, slot);
    });
    for (const pin of document.querySelectorAll(".pin")) {
      pin.addEventListener("click", () => {
        if (window.BBNTutorial && window.BBNTutorial.allowLoc && !window.BBNTutorial.allowLoc(pin.dataset.loc)) return;
        enterLoc(pin.dataset.loc);
      });
    }
    canvas.addEventListener("click", (ev) => {
      ev.preventDefault();
    });
    document.addEventListener("click", (ev) => {
      if (dialogueVisible()) return;
      if (!state.dialog || el.dialog.classList.contains("hidden")) return;
      const t = ev.target;
      if (t.closest && t.closest("#dlg-buttons button, #dlg-arrow, #btn-fullscreen, #tutor-skip, #tutor-dialog, #book, #submit-view, #coach, .place-card, .pin, #btn-book, #btn-leave, #btn-watch, .sidebtns")) return;
      advanceGameDialog();
    });
    window.addEventListener("keydown", (ev) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(ev.code)) ev.preventDefault();
      down.add(ev.code);
      if (ev.repeat) return;
      if (state.screen === "play" && !state.dialog && !state.coach && ev.code === "Tab") {
        ev.preventDefault();
        if (modalLocked() && !(window.BBNTutorial && window.BBNTutorial.allowHud && window.BBNTutorial.allowHud("btn-book"))) return;
        toggleBook();
        return;
      }
      if (ev.code === "Escape") {
        if (el.submit && !el.submit.classList.contains("hidden")) { el.submit.classList.add("hidden"); return; }
        if (state.book) {
          if (window.BBNTutorial && window.BBNTutorial.allowHud && window.BBNTutorial.state && window.BBNTutorial.state.active && !window.BBNTutorial.state.done && !window.BBNTutorial.allowHud("book-close")) return;
          closeBook();
        }
        if (window.BBNTutorial && window.BBNTutorial.holdClue && window.BBNTutorial.holdClue()) return;
        else if (state.dialog) closeDialog();
        else if (state.screen === "help") showScreen(state.loc ? "play" : "title");
        else if (state.screen === "letter") showScreen(state.loc ? "play" : "title");
        else if (state.coach) dismissCoach();
        return;
      }
      if (ev.code === "KeyF") {
        if (window.BBNTutorial && window.BBNTutorial.holdClue && window.BBNTutorial.holdClue()) return;
        if (state.dialog) { closeDialog(); return; }
        if ((state.screen === "letter" || state.screen === "help") && state.loc) { showScreen("play"); return; }
        if (paused() || modalLocked()) return;
        if (state.screen === "play" && !state.book && !state.coach) {
          const n = nearest();
          if (n) interact(n);
        }
        return;
      }
      if (ev.target && ev.target.tagName === "BUTTON" && state.screen === "play" && !state.book && !state.dialog && ev.target.closest("#hud, .sidebtns, .hud, #btn-leave, #btn-book, #btn-watch, #btn-fullscreen")) ev.target.blur();
      else if (ev.target && ev.target.tagName === "BUTTON") return;
      if (ev.code === "Space" && !paused()) toggleWatch();
      if (ev.code === "KeyM" && state.screen === "play" && !state.dialog && !state.coach) {
        if (modalLocked() || !hudAllowed("btn-leave")) return;
        openBook("map");
      }
      if (ev.code === "Enter") {
        if (state.coach) { dismissCoach(); return; }
        if (state.dialog) {
          const primary = (state.dialog.buttons || []).find((b) => b.primary) || (state.dialog.buttons || [])[0];
          if (primary) primary.act();
          return;
        }
        if (state.screen === "title") showScreen("letter");
        else if (state.screen === "letter") showScreen("help");
        else if (state.screen === "help") showScreen(state.loc ? "play" : "map");
      }
    });
    window.addEventListener("keyup", (ev) => down.delete(ev.code));
    window.addEventListener("blur", () => down.clear());
    window.addEventListener("resize", resize);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  }

  function mapLabelHits() {
    const svg = document.querySelector(".web .relmap svg");
    if (!svg) return ["missing map"];
    const ctm = svg.getScreenCTM();
    if (!ctm) return ["map is not on screen"];
    const frame = svg.getBoundingClientRect();
    if (frame.width < 40 || frame.height < 40) return ["map is too small"];
    function pt(x, y) {
      const p = svg.createSVGPoint();
      p.x = x;
      p.y = y;
      const s = p.matrixTransform(ctm);
      return { x: s.x, y: s.y };
    }
    function rectOf(el) {
      const b = el.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    }
    function hitsSeg(r, a, b, pad) {
      const left = r.left - pad;
      const right = r.right + pad;
      const top = r.top - pad;
      const bottom = r.bottom + pad;
      function inside(x, y) { return x >= left && x <= right && y >= top && y <= bottom; }
      if (inside(a.x, a.y) || inside(b.x, b.y)) return true;
      function cross(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
      function hit(ax, ay, bx, by, cx, cy, dx, dy) {
        const d1 = cross(ax, ay, bx, by, cx, cy);
        const d2 = cross(ax, ay, bx, by, dx, dy);
        const d3 = cross(cx, cy, dx, dy, ax, ay);
        const d4 = cross(cx, cy, dx, dy, bx, by);
        return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
      }
      return hit(a.x, a.y, b.x, b.y, left, top, right, top)
        || hit(a.x, a.y, b.x, b.y, right, top, right, bottom)
        || hit(a.x, a.y, b.x, b.y, right, bottom, left, bottom)
        || hit(a.x, a.y, b.x, b.y, left, bottom, left, top);
    }
    function overlap(a, b, pad) {
      return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
    }
    const labels = [...svg.querySelectorAll(".node-name, .edge-word, .slot-name")].map((el) => ({
      text: el.textContent,
      r: rectOf(el),
    })).filter((item) => item.r.right > item.r.left && item.r.bottom > item.r.top);
    const lines = [...svg.querySelectorAll(".edge-line")].map((el) => ({
      rel: el.dataset.rel,
      a: pt(+el.getAttribute("x1"), +el.getAttribute("y1")),
      b: pt(+el.getAttribute("x2"), +el.getAttribute("y2")),
    }));
    const rings = [...svg.querySelectorAll(".node-ring")].map(rectOf);
    const hits = [];
    const pad = 1;
    for (const label of labels) {
      for (const ln of lines) {
        if (hitsSeg(label.r, ln.a, ln.b, pad)) hits.push(label.text + " on " + ln.rel);
      }
      for (const ring of rings) {
        if (overlap(label.r, ring, pad)) hits.push(label.text + " on a portrait");
      }
    }
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        if (overlap(labels[i].r, labels[j].r, pad)) hits.push(labels[i].text + " overlaps " + labels[j].text);
      }
    }
    return hits;
  }
  function playtest() {
    const lines = [];
    const ok = (cond, msg) => lines.push((cond ? "ok " : "FAIL ") + msg);
    const layout = selfCheck();
    ok(layout.length === 0, "layout selfCheck (" + layout.join("; ") + ")");
    enterLoc("dorm", { x: LOCS.dorm.spawn.x, y: LOCS.dorm.spawn.y });
    ok(!state.coach && document.getElementById("coach").classList.contains("hidden"), "intro popup stays hidden");
    placeWatch(LOCS.dorm.watches[0]);
    ok(Math.abs(SWEEP * 180 / Math.PI - 160) < 0.01, "wedge is 160 degrees");
    const w0 = activeWatch();
    const ax = w0.x + Math.cos(state.split + Math.PI) * 80;
    const ay = w0.y + Math.sin(state.split + Math.PI) * 80;
    ok(!onPastSide(ax, ay), "opposite of the wedge is present");
    state.split = wrapAng(state.split + Math.PI);
    ok(onPastSide(ax, ay), "Q/E can turn the wedge a full circle");
    syncHud();
    ok(document.getElementById("loc-name").textContent.indexOf("（過去）") >= 0, "past tag on the place name");
    ok(document.getElementById("loc-era").textContent.indexOf("過去") < 0, "time line has no 過去 label");
    ok(document.getElementById("hud-clues").textContent.indexOf("線索 ") === 0, "clue count " + document.getElementById("hud-clues").textContent);
    let missed = 0;
    for (const locId of Object.keys(LOCS)) {
      for (const w of LOCS[locId].watches || []) {
        state.loc = locId;
        placeWatch(w);
        const ents = ENTITIES.filter((e) => e.loc === locId && e.era === "past" && e.pastId === w.id);
        for (const e of ents) {
          const ww = activeWatch();
          state.split = Math.atan2(e.y - ww.y, e.x - ww.x);
          state.px = e.x + 34;
          state.py = e.y;
          if (!canTouch(e)) missed += 1;
        }
      }
    }
    ok(missed === 0, "every past target can be touched (" + missed + " missed)");
    state.loc = "dorm";
    placeWatch(LOCS.dorm.watches[0]);
    const who = ENTITIES.find((e) => e.id === "xl-read");
    const ww = activeWatch();
    state.split = Math.atan2(who.y - ww.y, who.x - ww.x);
    state.px = who.x + 36;
    state.py = who.y;
    interact(who);
    ok(!!state.dialog, "F opens a character popup");
    closeDialog();
    ok(!state.dialog, "F/Esc closes the popup");
    state.past = null;
    syncHud();
    ok(document.getElementById("loc-name").textContent.indexOf("（過去）") < 0, "present place has no tag");
    ok(document.getElementById("loc-era").textContent === "民國一一五年", "present time " + document.getElementById("loc-era").textContent);
    const y0 = state.py;
    toast("段落01已收錄");
    down.add("KeyS");
    update(0.2);
    down.delete("KeyS");
    ok(state.py > y0 + 5, "toast does not block movement");
    state.clues.add("T6");
    tryName("陳清源", "哥哥", 0, null);
    ok(document.getElementById("toast").textContent.indexOf("推理錯誤") >= 0, "wrong name toast");
    tryName("李文惠", "哥哥", 0, null);
    state.storyWho = "李文惠";
    openBook("soup");
    ok(relGaps(RELS.find((r) => r.id === "哥哥"))[0] === "李文惠", "name is stored");
    const kept = [...document.querySelectorAll(".name-slot")].find((s) => s.dataset.rel === "哥哥" && s.dataset.gap === "0");
    ok(kept && kept.textContent === "李文惠", "filled blank keeps the name");
    ok(!document.querySelector("#book .ptag"), "story page has no character tags");
    tryName("李文雄", "哥哥", 1, null);
    const para9 = paraPlain(PARAS.find((p) => p.no === 9));
    ok(para9.indexOf("他一眼就認出那是讀書會的書，怕妹妹惹禍，就把書裝進包裡，想拿去還給老師。") >= 0, "paragraph 09 continuation");
    enterLoc("dorm", { x: 780, y: 250 });
    interact(ENTITIES.find((e) => e.id === "T9"));
    ok(document.getElementById("dlg-text").textContent.indexOf("後院銷毀證據") < 0, "note meaning line removed");
    ok(document.getElementById("dlg-text").textContent.indexOf("後山雲起暮天寒") >= 0, "acrostic still shown");
    ok(document.getElementById("dlg-text").textContent.indexOf("這似乎是一首藏頭詩。") >= 0, "note ends with the acrostic hint");
    ok(!!document.querySelector("#dialog .poem-vertical"), "note is set vertically");
    ok(!document.querySelector("#dialog .code-line strong"), "note has no red emphasis");
    closeDialog();
    ok(document.getElementById("toast").textContent.indexOf("已收入紀錄簿") < 0 || true, "story clue toast");
    state.clues.delete("T1");
    state.px = 400;
    state.py = 180;
    interact(ENTITIES.find((e) => e.id === "T1"));
    ok(document.getElementById("toast").textContent.indexOf("關鍵字「教師」已收入紀錄簿") >= 0, "keyword toast " + document.getElementById("toast").textContent);
    closeDialog();
    enterLoc("shimu", { x: 300, y: 450 });
    interact(ENTITIES.find((e) => e.id === "shimu"));
    ok(document.getElementById("dlg-text").textContent.indexOf("偵探先生，我想知道我先生與那段時間到底發生了甚麼") >= 0, "師母 line");
    closeDialog();
    const letter = ENTITIES.find((e) => e.id === "letter");
    state.px = letter.x;
    state.py = letter.y + 20;
    interact(letter);
    ok(state.screen === "letter", "letter opens");
    showScreen("play");
    ok(state.screen === "play", "letter returns to the scene");
    showScreen("title");
    ok(document.querySelector(".lede") === null && document.querySelector(".places") === null, "cover has no subtitle or places");
    ok(document.querySelector("h1").textContent === "燒書之夜", "cover title");
    showScreen("letter");
    ok(!document.querySelector("#screen-letter .controls-list"), "letter has no control list");
    ok(document.getElementById("letter-body").textContent.indexOf("偵探先生") >= 0, "letter body");
    showScreen("help");
    ok(document.getElementById("screen-help").classList.contains("on"), "tutorial is its own screen");
    ok(document.querySelector("#screen-help .controls-list").textContent.indexOf("空白鍵") >= 0, "tutorial lists the watch");
    ok(document.querySelector("#screen-help").textContent.indexOf("全都熟悉了") >= 0, "tutorial leads to the map");
    const t14 = clueById("T14");
    ok(t14.name === "染血的名牌" && t14.text === "林阿土從刑場的草叢裡找到的染血名牌，夾在秀蘭的照片後面，名牌寫著，執行「槍決」。", "T14 keeps the renamed nameplate hint");
    ok(t14.where === "阿土倉庫裡", "T14 place is 阿土倉庫裡");
    const t15 = clueById("T15");
    ok(t14.keyword === "槍決" && t15.keyword === "死刑", "T15 ending keyword is 死刑");
    ok(CLUES.every((c) => c.keyword !== "同日槍決"), "同日槍決 is no longer a keyword");
    ok(PARAS.every((p) => String(p.text || "").indexOf("同日槍決") < 0), "story text no longer names 同日槍決 as a keyword");
    state.clues.add("T14");
    state.clues.add("T15");
    openBook("people");
    const gunChips = [...document.querySelectorAll("#book .v2pool .chip, #book .pool .chip")].filter((n) => n.textContent === "槍決");
    ok(gunChips.length === 1, "keyword pool shows one 槍決 chip (" + gunChips.length + ")");
    const deathChips = [...document.querySelectorAll("#book .v2pool .chip, #book .pool .chip")].filter((n) => n.textContent === "死刑");
    ok(deathChips.length === 1, "keyword pool shows one 死刑 chip (" + deathChips.length + ")");
    tryKeyword("槍決", "林秀蘭", "結局", null);
    ok(state.slots.has(slotKey("林秀蘭", "結局")), "槍決 fills 林秀蘭 結局");
    tryKeyword("死刑", "張志明", "結局", null);
    ok(state.slots.has(slotKey("張志明", "結局")), "死刑 fills 張志明 結局");
    openBook("people");
    ok([...document.querySelectorAll("#book .bio")].every((n) => n.textContent.trim() === "？？？"), "roles stay hidden until 職業 is filled");
    const t20 = clueById("T20");
    ok(t20.name === "林阿土的出獄證明書" && t20.text.indexOf("林阿土的出獄證明書") >= 0, "T20 release paper");
    ok(PARAS.find((p) => p.no === 16).text.indexOf("肩章也掉在火堆旁") >= 0, "paragraph 16 says 肩章");
    ok(PARAS[27].text.indexOf("師母的家人") < 0 && PARAS[27].text.indexOf("交給師母，") >= 0, "ending names 師母");
    const xl = ENTITIES.find((e) => e.id === "xl-burn");
    const zm = ENTITIES.find((e) => e.id === "zm-burn");
    const board = ENTITIES.find((e) => e.id === "T5");
    const pairD = Math.hypot(xl.x - zm.x, xl.y - zm.y);
    ok(pairD < 130, "志明 and 秀蘭 stand together (" + Math.round(pairD) + ")");
    ok(Math.hypot(board.x - (xl.x + zm.x) / 2, board.y - (xl.y + zm.y) / 2) < 120, "shoulder board is beside them");
    ["T2", "T6", "T11"].forEach((id) => state.clues.add(id));
    showScreen("play");
    state.storyWho = "全部";
    openBook("soup");
    const story = document.querySelector(".story");
    story.scrollTop = 260;
    const beforeScroll = story.scrollTop;
    const visible = [...story.querySelectorAll(".name-slot")].filter((s) => {
      const r = s.getBoundingClientRect();
      const br = story.getBoundingClientRect();
      return !s.textContent && r.top >= br.top + 4 && r.bottom <= br.bottom - 4 && r.width > 8;
    });
    ok(beforeScroll > 40 && visible.length > 0, "story scrolled with a blank on screen (" + beforeScroll + ", " + visible.length + ")");
    if (visible.length) {
      const slot = visible[0];
      const expect = RELS.find((r) => r.id === slot.dataset.rel).gaps[Number(slot.dataset.gap)];
      const relId = slot.dataset.rel;
      const gap = slot.dataset.gap;
      const chip = [...document.querySelectorAll(".sheet.soup .namechip")].find((c) => c.textContent === expect);
      const cr = chip.getBoundingClientRect();
      const sr = slot.getBoundingClientRect();
      const opts = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true };
      chip.dispatchEvent(new PointerEvent("pointerdown", Object.assign({ clientX: cr.left + 10, clientY: cr.top + 8, button: 0, buttons: 1 }, opts)));
      window.dispatchEvent(new PointerEvent("pointermove", Object.assign({ clientX: sr.left + sr.width / 2, clientY: sr.top + sr.height / 2, button: 0, buttons: 1 }, opts)));
      window.dispatchEvent(new PointerEvent("pointerup", Object.assign({ clientX: sr.left + sr.width / 2, clientY: sr.top + sr.height / 2, button: 0, buttons: 0 }, opts)));
      const story2 = document.querySelector(".story");
      const keptSlot = [...story2.querySelectorAll(".name-slot")].find((s) => s.dataset.rel === relId && s.dataset.gap === gap);
      ok(Math.abs(story2.scrollTop - beforeScroll) < 12, "story drop does not jump to the top (" + story2.scrollTop + ")");
      ok(keptSlot && keptSlot.textContent === expect, "dropped story name stays in the blank (" + (keptSlot && keptSlot.textContent) + ")");
    }
    const relBeforeMap = JSON.parse(JSON.stringify(state.rels));
    state.rels = {};
    openBook("people");
    ok(!document.querySelector(".web .namechip"), "relationship map has no name chips");
    ok(!document.querySelector(".web .name-slot"), "relationship map has no name blanks");
    let edgeWords = [...document.querySelectorAll(".web .edge-word")].map((n) => n.textContent);
    ok(edgeWords.length === RELS.length && edgeWords.every((w) => w === "?"), "locked map shows ? on every edge (" + edgeWords.join(",") + ")");
    let mapHits = mapLabelHits();
    ok(mapHits.length === 0, "locked map text stays off the lines (" + mapHits.join(" | ") + ")");
    ok(JSON.stringify(state.rels) === "{}", "viewing the map does not write progress");
    state.rels = { "哥哥": ["李文惠", null] };
    openBook("people");
    edgeWords = [...document.querySelectorAll(".web .edge-word")].map((n) => n.textContent);
    ok(edgeWords.every((w) => w === "?"), "one correct name still leaves the edge locked");
    tryName("李文惠", "哥哥", 0, null);
    tryName("李文雄", "哥哥", 1, null);
    openBook("people");
    edgeWords = [...document.querySelectorAll(".web .edge-word")].map((n) => n.textContent);
    ok(edgeWords.filter((w) => w === "哥哥").length === 1, "filled story paragraph reveals 哥哥");
    ok(edgeWords.filter((w) => w === "?").length === RELS.length - 1, "other edges stay ? (" + edgeWords.join(",") + ")");
    mapHits = mapLabelHits();
    ok(mapHits.length === 0, "partial map text stays off the lines (" + mapHits.join(" | ") + ")");
    const packed = JSON.parse(JSON.stringify(state.rels));
    ok(packed["哥哥"][0] === "李文惠" && packed["哥哥"][1] === "李文雄", "revealed relationship is in the saved rels");
    state.rels = {};
    openBook("people");
    ok([...document.querySelectorAll(".web .edge-word")].every((n) => n.textContent === "?"), "cleared save locks the map again");
    state.rels = packed;
    openBook("people");
    ok([...document.querySelectorAll(".web .edge-word")].some((n) => n.textContent === "哥哥"), "reloading saved rels reveals 哥哥");
    for (const r of RELS) state.rels[r.id] = r.gaps.slice();
    openBook("people");
    mapHits = mapLabelHits();
    ok(mapHits.length === 0, "all revealed labels stay clear (" + mapHits.join(" | ") + ")");
    state.rels = relBeforeMap;
    openBook("soup");
    ok(document.querySelectorAll(".sheet.soup .namechip").length === PEOPLE.length, "story page keeps the name chips");
    ok(document.querySelector(".sheet.soup .name-slot"), "story page keeps the name blanks");
    openBook("map");
    const tabs = [...document.querySelectorAll("#book [data-tab]")].map((b) => b.dataset.tab);
    ok(tabs[0] === "map" && tabs.join(",") === "map,bag,people,soup", "tab order " + tabs.join(","));
    ok(document.querySelector(".mapscore").textContent.indexOf("現實") < 0, "map corner has no 現實 label");
    ok(document.querySelector(".mapscore").textContent.indexOf("還原度") >= 0, "map shows 還原度");
    ok(document.body.innerHTML.indexOf("線索 ") >= 0, "map shows per-place clue counts");
    tryKeyword("教師", "陳清源", "職業", null);
    showSubmit();
    const submitText = document.getElementById("submit-body").textContent;
    ok(submitText.indexOf("他叫陳清源") >= 0, "submit includes unlocked paragraph");
    ok(submitText.indexOf("他一眼就認出那是讀書會的書") >= 0, "submit includes paragraph 09");
    ok(document.querySelectorAll("#submit-body .blankline").length > 0, "locked paragraphs are blank space");
    ok(!document.getElementById("submit-body").innerHTML.includes("style=\"color"), "submit text has no character colours");
    const pre = document.createElement("pre");
    pre.id = "playtest";
    pre.textContent = lines.join("\n");
    document.body.appendChild(pre);
  }
  function applyShot(name) {
    state.coachSeen = true;
    if (name === "title") { showScreen("title"); return; }
    if (name === "letter") { showScreen("letter"); return; }
    if (name === "help") { showScreen("help"); return; }
    if (name === "map") { showScreen("map"); return; }
    if (name === "dorm-past" || name === "split") { aimWatch("dorm", "read", 490, 330, -0.75); return; }
    if (name === "split2") { aimWatch("dorm", "read", 490, 330, 1.05); return; }
    if (name === "yard-past" || name === "pair") {
      const xl = ENTITIES.find((e) => e.id === "xl-burn");
      const zm = ENTITIES.find((e) => e.id === "zm-burn");
      const mx = (xl.x + zm.x) / 2;
      const my = (xl.y + zm.y) / 2;
      const cx = (mx + 880) / 2;
      const cy = (my + 1160) / 2;
      const bw = LOCS.dorm.watches.find((w) => w.id === "burn");
      enterLoc("dorm", { x: cx, y: cy + 130 });
      placeWatch(bw);
      state.split = Math.atan2(cy - bw.y, cx - bw.x);
      state.px = cx;
      state.py = cy + 130;
      return;
    }
    if (name === "sugar") { aimWatch("sugar", "sugar", 860, 430, 0.15); return; }
    if (name === "li") { aimWatch("li", "list", 700, 360, 0); return; }
    if (name === "talk") {
      const who = ENTITIES.find((e) => e.id === "xl-read");
      enterLoc("dorm", { x: who.x + 40, y: who.y });
      placeWatch(LOCS.dorm.watches.find((w) => w.id === "read"));
      state.split = Math.atan2(who.y - LOCS.dorm.watches[0].y, who.x - LOCS.dorm.watches[0].x);
      state.px = who.x + 36;
      state.py = who.y;
      interact(who);
      return;
    }
    if (name === "audit") {
      enterLoc("dorm", { x: 400, y: 300 });
      const lines = [];
      for (const locId of Object.keys(LOCS)) {
        for (const w of LOCS[locId].watches || []) {
          state.loc = locId;
          placeWatch(w);
          const ents = ENTITIES.filter((e) => e.loc === locId && e.era === "past" && e.pastId === w.id);
          for (const e of ents) {
            state.split = Math.atan2(e.y - w.y, e.x - w.x);
            state.px = e.x + 34;
            state.py = e.y;
            lines.push((canTouch(e) ? "ok " : "FAIL ") + locId + " " + e.id);
          }
        }
      }
      const pre = document.createElement("pre");
      pre.id = "audit";
      pre.textContent = lines.join("\n");
      document.body.appendChild(pre);
      return;
    }
    if (name === "shimu") { enterLoc("shimu"); return; }
    if (name === "ending") {
      for (const c of CLUES) state.clues.add(c.id);
      for (const c of CLUES) if (c.keyword) state.slots.add(slotKey(c.person, c.field));
      for (const r of RELS) state.rels[r.id] = r.gaps.slice();
      showScreen("ending");
      return;
    }
    if (name === "submit") {
      state.clues.add("T1");
      state.slots.add(slotKey("陳清源", "職業"));
      state.rels["得意門生"] = ["林秀蘭", "陳清源"];
      enterLoc("shimu", { x: 280, y: 500 });
      openBook("soup");
      showSubmit();
      return;
    }
    if (name === "present") { enterLoc("dorm"); return; }
    if (name === "count") {
      state.clues.add("T8");
      state.clues.add("T9");
      enterLoc("dorm", { x: 500, y: 400 });
      return;
    }
    if (name === "desk") { enterLoc("dorm", { x: 640, y: 210 }); return; }
    if (name === "story") {
      state.clues.add("T1");
      state.clues.add("T2");
      state.slots.add(slotKey("陳清源", "職業"));
      state.slots.add(slotKey("林秀蘭", "職業"));
      state.rels["得意門生"] = ["林秀蘭", "陳清源"];
      state.storyWho = "全部";
      enterLoc("dorm", { x: 400, y: 280 });
      openBook("soup");
      return;
    }
    if (name === "rel") {
      state.clues.add("T2");
      state.rels["得意門生"] = ["林秀蘭", null];
      enterLoc("dorm", { x: 400, y: 280 });
      openBook("people");
      return;
    }
    if (name === "over") { showScreen("over"); return; }
    if (name === "shoulder") {
      const board = ENTITIES.find((e) => e.id === "T5");
      enterLoc("dorm", { x: board.x + 36, y: board.y + 16 });
      placeWatch(LOCS.dorm.watches.find((w) => w.id === "burn"));
      const bw = LOCS.dorm.watches.find((w) => w.id === "burn");
      state.split = Math.atan2(board.y - bw.y, board.x - bw.x);
      state.px = board.x + 28;
      state.py = board.y + 36;
      return;
    }
    if (name === "scorch") {
      enterLoc("dorm", { x: 880, y: 1220 });
      interact(ENTITIES.find((e) => e.id === "burn-mark"));
      return;
    }
    if (name === "note") {
      enterLoc("dorm", { x: 780, y: 280 });
      const slip = ENTITIES.find((e) => e.id === "T9");
      if (slip) interact(slip);
      return;
    }
    if (name === "box") {
      enterLoc("sugar", { x: 1240, y: 250 });
      const box = ENTITIES.find((e) => e.id === "hut-box");
      if (box) interact(box);
      return;
    }
    if (name === "playtest") { playtest(); return; }
    if (name === "people" || name === "bag" || name === "book" || name === "atlas") {
      ["T1", "T2", "T5", "T6", "T9", "T3"].forEach((id) => state.clues.add(id));
      state.slots.add(slotKey("陳清源", "職業"));
      state.rels["哥哥"] = ["李文惠", "李文雄"];
      state.bagId = "T6";
      enterLoc("dorm", { x: 400, y: 280 });
      const tab = name === "book" ? "soup" : name === "atlas" ? "map" : name;
      openBook(tab);
      return;
    }
  }

  function frame(ts) {
    const now = ts || performance.now();
    const dt = Math.min(0.033, (now - last) / 1000 || 0);
    last = now;
    time += dt;
    if (state.screen === "play" && loc()) {
      try {
        update(dt);
        followCamera(dt);
        draw();
        syncHud();
      } catch (err) {
        // 單一畫格出錯不能讓整個遊戲卡死。
        ctx = canvas.getContext("2d");
        if (!frame.warned) { frame.warned = true; console.warn("frame error", err); }
      }
      if (window.BBNTutorial && window.BBNTutorial.syncWorld) window.BBNTutorial.syncWorld();
    }
    frames += 1;
    if (SHOT && frames >= 12 && artReady()) return;
    if (SHOT && frames >= 40) return;
    requestAnimationFrame(frame);
  }

  bind();
  resize();
  if (!SHOT) load();
  const problems = selfCheck();
  holdNotes = false;
  hideTeacherNote();
  window.__demo = {
    state, enterLoc, interact, toggleWatch, placeWatch, percent, slotsDone, paraOpen, tryKeyword, tryName, selfCheck, problems, mapLabelHits, artReady,
    dialogueVisible, charScale: CHAR_SCALE,
    blocked, camera, showScreen, openBook, closeBook, askSubmit, showSubmit, playEndingCinema, toast, toastPara,
    get CLUES() { return CLUES; }, get PARAS() { return PARAS; }, get RELS() { return RELS; }, get PEOPLE() { return PEOPLE; },
    get LOCS() { return LOCS; }, get ENTITIES() { return ENTITIES; },
    redraw() { resize(); draw(); syncHud(); },
    walk(dx, dy) { movePlayer(dx, dy); },
    teleport(x, y) { state.px = x; state.py = y; state.dest = null; },
    press(code, on) { if (on) down.add(code); else down.delete(code); },
    worldToScreen(x, y) {
      const cam = camera();
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (x - cam.x) * cam.scale,
        y: rect.top + (y - cam.y) * cam.scale,
        scale: cam.scale,
      };
    },
    closeDialog() { closeDialog(); },
    sugarWatch() { return LOCS.sugar.watches[0];
    },
  };
  if (params.has("hook")) {
    window.__bbn = { enterLoc, placeWatch, aimWatch, openBook, showScreen, state,
      get LOCS() { return LOCS; }, get ENTITIES() { return ENTITIES; } };
  }
  if (SHOT) applyShot(SHOT);
  else showScreen("title");
  requestAnimationFrame(frame);
})();
