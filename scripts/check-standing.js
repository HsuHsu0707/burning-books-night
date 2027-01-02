/* Foot-box audit: every NPC/silhouette versus solid colliders and furniture rects. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { window: {}, console };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/content.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/layout.js"), "utf8"), ctx);
const D = ctx.DOUNAN;

// Extra furniture seen in the scene art but not always tagged as its own collider.
const FURNITURE = [
  { loc: "dorm", id: "library-table-north", x: 318, y: 828, w: 236, h: 112 },
  { loc: "dorm", id: "library-table-south", x: 292, y: 1036, w: 250, h: 142 },
  { loc: "dorm", id: "study-desk", x: 933, y: 705, w: 234, h: 72 },
  { loc: "dorm", id: "library-south-beam", x: 230, y: 1248, w: 390, h: 36 },
  { loc: "dorm", id: "burn-fire", x: 580, y: 400, w: 230, h: 120 },
  { loc: "dorm", id: "yard-bench", x: 375, y: 525, w: 162, h: 72 },
  { loc: "li", id: "wenxiong-desk", x: 253, y: 214, w: 152, h: 148 },
  { loc: "li", id: "living-desk", x: 852, y: 214, w: 169, h: 115 },
  { loc: "shimu", id: "living-table", x: 332, y: 500, w: 156, h: 130 },
];

// Library cushions. A seated reader may occupy one; anyone standing may not.
const STOOLS = [
  { loc: "dorm", id: "stool-north-left", x: 338, y: 918, w: 52, h: 48 },
  { loc: "dorm", id: "stool-north-right", x: 430, y: 918, w: 52, h: 48 },
  { loc: "dorm", id: "stool-south-left", x: 338, y: 1196, w: 58, h: 50 },
  { loc: "dorm", id: "stool-south-right", x: 448, y: 1196, w: 56, h: 50 },
];

function rectOf(p) {
  if (p.kind === "room" || p.kind === "wall" || p.w != null && p.kind == null) return { x: p.x, y: p.y, w: p.w, h: p.h };
  if (p.kind === "wall") return { x: p.x, y: p.y, w: p.w, h: p.h };
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}
function hits(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
const CHAR_SCALE = 1.5;
function foot(e) {
  return { x: e.x - 14 * CHAR_SCALE, y: e.y - 4 * CHAR_SCALE, w: 28 * CHAR_SCALE, h: 14 * CHAR_SCALE };
}
function activeProp(p, e) {
  if (p.loc !== e.loc || !p.solid) return false;
  const era = e.era === "present" ? "present" : "past";
  if (p.era !== "all" && p.era !== era) return false;
  if (era === "past" && p.pastId && p.pastId !== e.pastId) return false;
  if (era === "present" && p.era === "past") return false;
  return true;
}

const people = D.ENTITIES.filter((e) => e.kind === "person" || e.kind === "silhouette" || e.kind === "talk");
const fails = [];
const rows = [];
for (const e of people) {
  const f = foot(e);
  const blockers = [];
  for (const p of D.PROPS) {
    if (!activeProp(p, e)) continue;
    if (e.sleep) continue;
    if (hits(f, rectOf(p))) blockers.push("collider " + p.x + "," + p.y);
  }
  for (const furn of FURNITURE) {
    if (furn.loc !== e.loc) continue;
    if (e.sleep) continue;
    if (hits(f, furn)) blockers.push("furniture " + furn.id);
  }
  for (const stool of STOOLS) {
    if (stool.loc !== e.loc) continue;
    if (!hits(f, stool)) continue;
    if (e.sit) continue;
    blockers.push("standing on " + stool.id);
  }
  if (e.sit && e.loc === "dorm" && e.pastId === "read") {
    const onStool = STOOLS.some((stool) => hits(f, stool));
    if (!onStool) blockers.push("seated reader is not on a cushion");
  }
  const near = { x: f.x - 6 * CHAR_SCALE, y: f.y - 6 * CHAR_SCALE, w: f.w + 12 * CHAR_SCALE, h: f.h + 12 * CHAR_SCALE };
  for (const p of D.PROPS) {
    if (!activeProp(p, e)) continue;
    if (e.sleep) continue;
    if (hits(near, rectOf(p)) && !hits(f, rectOf(p))) blockers.push("too close to wall " + p.x + "," + p.y);
  }
  const line = [e.id, e.name, e.loc, e.era || "past", e.sit ? "sit" : "stand", e.x, e.y, blockers.length ? blockers.join("; ") : "clear"].join("\t");
  rows.push(line);
  if (blockers.length) fails.push(line);
}
for (let i = 0; i < people.length; i++) {
  for (let j = i + 1; j < people.length; j++) {
    const a = people[i];
    const b = people[j];
    if (a.loc !== b.loc || (a.era || "past") !== (b.era || "past") || (a.pastId || null) !== (b.pastId || null)) continue;
    if (Math.hypot(a.x - b.x, a.y - b.y) < 36 * CHAR_SCALE) {
      const line = a.id + " overlaps " + b.id;
      fails.push(line);
      rows.push(line);
    }
  }
}
console.log(rows.join("\n"));
console.log("checked", people.length, "figures");
if (fails.length) {
  console.error("FAIL", fails.length);
  process.exit(1);
}
console.log("STANDING OK");
