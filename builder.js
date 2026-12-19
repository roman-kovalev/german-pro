// ===== Level builder =====
// Paint your own level on the field: pick a tile from the palette, then click
// or drag on the field. Saved levels show up under "My levels".

const Builder = (() => {
  const MIN_SIZE = 3, MAX_COLS = 16, MAX_ROWS = 12;

  const PALETTE = [
    { ch: ".", emoji: "🟩", name: "Grass (eraser)" },
    { ch: "#", emoji: "🪨", name: "Rock" },
    { ch: "T", emoji: "🌳", name: "Tree" },
    { ch: "~", emoji: "🟦", name: "Water" },
    { ch: "c", emoji: "🪙", name: "Coin" },
    { ch: "R", emoji: "🤖", name: "Robot start" },
    { ch: "*", emoji: "⭐", name: "Star" },
  ];
  // One key and one door of each colour.
  for (const p of Engine.KEY_DOORS) {
    const name = p.color[0].toUpperCase() + p.color.slice(1);
    PALETTE.push({ ch: p.key, emoji: "🔑", name: name + " key", pair: p.color });
    PALETTE.push({ ch: p.door, emoji: "🚪", name: name + " door", pair: p.color });
  }
  // Tiles that can be on the field only once: placing one moves it.
  const UNIQUE = new Set(["R", "*", ...Engine.KEY_DOORS.flatMap((p) => [p.key, p.door])]);

  const $ = (id) => document.getElementById(id);
  const field = $("field");
  const titleInput = $("b-title"), textInput = $("b-text");
  const colsInput = $("b-cols"), rowsInput = $("b-rows");

  let draft = null;   // { id, title, text, map: [[ch, ...], ...] }
  let tool = "#";
  let painting = false;
  let returnKey = 0;  // level to go back to on Cancel

  // ---------- palette ----------
  const paletteBox = $("b-palette");
  for (const p of PALETTE) {
    const btn = document.createElement("button");
    btn.className = "b-tool";
    btn.dataset.ch = p.ch;
    btn.innerHTML = `<span class="${p.pair ? "pair-" + p.pair : ""}">${p.emoji}</span>${p.name}`;
    btn.onclick = () => selectTool(p.ch);
    paletteBox.appendChild(btn);
  }
  function selectTool(ch) {
    tool = ch;
    paletteBox.querySelectorAll(".b-tool").forEach((b) => {
      b.classList.toggle("selected", b.dataset.ch === ch);
    });
  }

  // ---------- drawing on the field ----------
  const draftLevel = () => ({
    title: "🛠 Building: " + (titleInput.value.trim() || "my level"),
    text: "Pick a tile below, then click or drag on the field to paint it.",
    map: draft.map.map((row) => row.join("")),
  });

  const show = () => Engine.preview(draftLevel());

  function find(ch) {
    for (let y = 0; y < draft.map.length; y++) {
      const x = draft.map[y].indexOf(ch);
      if (x >= 0) return { x, y };
    }
    return null;
  }

  function paint(x, y) {
    const map = draft.map;
    if (y < 0 || y >= map.length || x < 0 || x >= map[0].length) return;
    const here = map[y][x];
    if (here === tool) return;
    // The robot and the star can be moved, but not painted over.
    if (here === "R" || here === "*") return;
    if (UNIQUE.has(tool)) {
      const old = find(tool);
      if (old) map[old.y][old.x] = ".";
    }
    map[y][x] = tool;
    show();
  }

  function cellAt(e) {
    const rect = field.getBoundingClientRect();
    return {
      x: Math.floor((e.clientX - rect.left - field.clientLeft) / Engine.CELL),
      y: Math.floor((e.clientY - rect.top - field.clientTop) / Engine.CELL),
    };
  }

  field.addEventListener("pointerdown", (e) => {
    if (!draft) return;
    e.preventDefault();
    painting = true;
    const { x, y } = cellAt(e);
    paint(x, y);
  });
  field.addEventListener("pointermove", (e) => {
    if (!draft || !painting) return;
    const { x, y } = cellAt(e);
    paint(x, y);
  });
  window.addEventListener("pointerup", () => (painting = false));

  // ---------- size ----------
  function resize() {
    const clamp = (v, max) => Math.max(MIN_SIZE, Math.min(max, Number(v) || MIN_SIZE));
    const cols = clamp(colsInput.value, MAX_COLS);
    const rows = clamp(rowsInput.value, MAX_ROWS);
    colsInput.value = cols;
    rowsInput.value = rows;
    const robot = find("R"), star = find("*");
    const map = [];
    for (let y = 0; y < rows; y++) {
      map.push([]);
      for (let x = 0; x < cols; x++) {
        const ch = draft.map[y]?.[x] ?? ".";
        map[y].push(ch === "R" || ch === "*" ? "." : ch);
      }
    }
    // Keep the robot and the star on the field, pushed inside if needed.
    const r = { x: Math.min(robot.x, cols - 1), y: Math.min(robot.y, rows - 1) };
    let s = { x: Math.min(star.x, cols - 1), y: Math.min(star.y, rows - 1) };
    if (s.x === r.x && s.y === r.y) s = { x: r.x === 0 ? 1 : r.x - 1, y: r.y };
    map[r.y][r.x] = "R";
    map[s.y][s.x] = "*";
    draft.map = map;
    show();
  }
  colsInput.addEventListener("change", resize);
  rowsInput.addEventListener("change", resize);

  // ---------- opening and closing ----------
  function open(level) {
    returnKey = Engine.currentKey();
    draft = {
      id: level.id,
      map: level.map.map((row) => [...row]),
    };
    titleInput.value = level.title;
    textInput.value = level.text || "";
    colsInput.value = draft.map[0].length;
    rowsInput.value = draft.map.length;
    $("b-msg").textContent = "";
    document.body.classList.add("building");
    selectTool("#");
    show();
  }

  function close(key) {
    draft = null;
    document.body.classList.remove("building");
    Engine.setLevel(key);
  }

  function newLevel() {
    const cols = 10, rows = 6;
    const map = Array.from({ length: rows }, () => ".".repeat(cols));
    map[0] = "R" + map[0].slice(1);
    map[rows - 1] = map[rows - 1].slice(0, -1) + "*";
    open({ title: "", text: "", map });
  }

  function editCurrent() {
    const key = Engine.currentKey();
    const lvl = Engine.getLevel(key);
    if (Engine.isCustom(key)) open(lvl);
    // A built-in level can't be changed, but it can be copied.
    else open({ title: "Copy of " + lvl.title, text: lvl.text, map: lvl.map });
  }

  // A door without its key can never be opened.
  function problem() {
    for (const p of Engine.KEY_DOORS) {
      if (find(p.door) && !find(p.key)) {
        return `The ${p.dot} ${p.color} door has no key. Add the ${p.color} key or remove the door.`;
      }
    }
    return "";
  }

  function saveAndPlay() {
    $("b-msg").textContent = problem();
    if ($("b-msg").textContent) return;
    const key = Engine.saveCustom({
      id: draft.id,
      title: titleInput.value.trim() || "My level",
      text: textInput.value.trim(),
      map: draft.map.map((row) => row.join("")),
    });
    close(key);
  }

  function deleteCurrent() {
    const key = Engine.currentKey();
    if (!Engine.isCustom(key)) return;
    if (!confirm(`Delete "${Engine.getLevel(key).title}"? This can't be undone.`)) return;
    Engine.deleteCustom(key);
    Engine.setLevel(0);
  }

  // Edit says "Copy & edit" on built-in levels; only own levels can be deleted.
  Engine.onLevelChange((key) => {
    const own = Engine.isCustom(key);
    $("edit-level").textContent = own ? "✏️ Edit" : "✏️ Copy & edit";
    $("delete-level").style.display = own ? "" : "none";
  });

  $("new-level").onclick = newLevel;
  $("edit-level").onclick = editCurrent;
  $("delete-level").onclick = deleteCurrent;
  $("b-save").onclick = saveAndPlay;
  $("b-cancel").onclick = () => close(returnKey);
})();
