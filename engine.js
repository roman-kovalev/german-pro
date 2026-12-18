// ===== Core engine =====
// program.js calls commands like moveRight(5) or jumpRight(). They don't move
// the robot right away; they add commands to a list. The Start button then
// plays the list back one step at a time on the chosen level (levels.js).

const Engine = (() => {
  const CELL = 44;          // cell size in pixels
  const STEP_DELAY = 180;   // ms per step; lower is faster
  const JUMP_DELAY = 420;   // ms per jump

  const TILE_EMOJI = { "#": "🪨", T: "🌳", c: "🪙", k: "🔑", D: "🚪" };

  const commands = [];

  // Level state
  let levelIndex = 0;
  let grid = [];       // grid[y][x] = map character
  let tiles = {};      // "x,y" -> tile element, so it can be removed later
  let start, star, pos;
  let coinsTotal = 0, coinsLeft = 0, hasKey = false;

  // Run state
  let running = false;
  let finished = false;
  let runId = 0; // goes up on every reset, so an old run knows to stop

  const $ = (id) => document.getElementById(id);
  const field = $("field"), hero = $("hero"), log = $("log");
  const errorBox = $("error"), resultBox = $("result"), statusBox = $("status");
  const startBtn = $("start"), levelSelect = $("level");

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- saved progress (kept in the browser) ----------
  function loadSaved(key, fallback) {
    try { return JSON.parse(localStorage.getItem("robot." + key)) ?? fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem("robot." + key, JSON.stringify(value)); } catch {}
  }
  let solved = loadSaved("solved", []);

  // ---------- drawing ----------
  function place(el, x, y) {
    el.style.left = x * CELL + "px";
    el.style.top = y * CELL + "px";
  }

  function makeTile(x, y, className, emoji) {
    const el = document.createElement("div");
    el.className = "tile " + className;
    el.style.width = el.style.height = CELL + "px";
    el.style.fontSize = CELL * 0.75 + "px";
    el.textContent = emoji || "";
    place(el, x, y);
    field.appendChild(el);
    return el;
  }

  function drawHero() {
    place(hero, pos.x, pos.y);
  }

  function updateStatus() {
    const parts = [];
    if (coinsTotal > 0) parts.push(`🪙 ${coinsTotal - coinsLeft} / ${coinsTotal}`);
    if (hasKey) parts.push("🔑 you have the key");
    statusBox.textContent = parts.join("    ");
  }

  function fillLevelSelect() {
    levelSelect.innerHTML = "";
    LEVELS.forEach((lvl, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = `${solved.includes(i) ? "✅" : "⬜"} Level ${i + 1}: ${lvl.title}`;
      levelSelect.appendChild(opt);
    });
    levelSelect.value = levelIndex;
  }

  // Build the field from the level map.
  function buildLevel() {
    const lvl = LEVELS[levelIndex];
    const rows = lvl.map.length;
    const cols = lvl.map[0].length;

    field.querySelectorAll(".tile").forEach((t) => t.remove());
    field.style.width = cols * CELL + "px";
    field.style.height = rows * CELL + "px";
    field.style.backgroundSize = `${CELL}px ${CELL}px`;

    $("level-title").textContent = `Level ${levelIndex + 1}: ${lvl.title}`;
    $("level-text").textContent = lvl.text;
    $("level-commands").textContent = "Commands: " + lvl.commands.join(", ");

    grid = lvl.map.map((row) => row.split(""));
    tiles = {};
    coinsTotal = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const ch = grid[y][x];
        if (ch === "R") { start = { x, y }; grid[y][x] = "."; }
        else if (ch === "*") { star = { x, y }; grid[y][x] = "."; }
        else if (ch === "~") makeTile(x, y, "water", "");
        else if (TILE_EMOJI[ch]) {
          if (ch === "c") coinsTotal++;
          tiles[x + "," + y] = makeTile(x, y, "thing", TILE_EMOJI[ch]);
        }
      }
    }
    const target = makeTile(star.x, star.y, "target", "⭐");
    target.id = "target";

    hero.style.width = hero.style.height = CELL + "px";
    hero.style.fontSize = CELL * 0.8 + "px";
  }

  function removeThing(x, y) {
    grid[y][x] = ".";
    const el = tiles[x + "," + y];
    if (el) { el.remove(); delete tiles[x + "," + y]; }
  }

  function leaveTrail() {
    makeTile(pos.x, pos.y, "trail", "");
  }

  function showError(msg) {
    errorBox.textContent = "😕 " + msg;
    errorBox.style.display = "block";
  }

  // ---------- program commands ----------
  function addCommand(cmd) {
    const line = document.createElement("div");
    line.className = "cmd";
    line.textContent = cmd.label;
    log.appendChild(line);
    commands.push({ ...cmd, line });
  }

  function addMove(name, dx, dy, steps) {
    if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 0) {
      showError(`${name}(${steps}): use a whole number, like ${name}(5)`);
      return;
    }
    addCommand({ type: "move", dx, dy, steps, label: `${name}(${steps})` });
  }

  function addJump(name, dx, dy, argCount) {
    if (argCount > 0) {
      showError(`${name}() doesn't need a number. A jump always goes over one cell.`);
      return;
    }
    addCommand({ type: "jump", dx, dy, label: `${name}()` });
  }

  // ---------- rules ----------
  const inside = (x, y) => y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;

  // Pick up whatever is on the robot's cell.
  function pickUp() {
    const ch = grid[pos.y][pos.x];
    if (ch === "c") { coinsLeft--; removeThing(pos.x, pos.y); }
    if (ch === "k") { hasKey = true; removeThing(pos.x, pos.y); }
    updateStatus();
  }

  // Try to walk one cell. Returns a problem message, "splash", or null if OK.
  function walk(dx, dy) {
    const nx = pos.x + dx, ny = pos.y + dy;
    if (!inside(nx, ny)) return "💥 edge of the field!";
    const ch = grid[ny][nx];
    if (ch === "#") return "💥 bumped into a rock!";
    if (ch === "T") return "💥 bumped into a tree!";
    if (ch === "D") {
      if (!hasKey) return "🔒 the door is locked!";
      removeThing(nx, ny); // the key opens the door
    }
    leaveTrail();
    pos = { x: nx, y: ny };
    drawHero();
    if (ch === "~") return "splash";
    pickUp();
    return null;
  }

  // Try to jump over one cell. Returns a problem message, "splash", or null.
  function jump(dx, dy) {
    const mx = pos.x + dx, my = pos.y + dy;           // cell we fly over
    const lx = pos.x + 2 * dx, ly = pos.y + 2 * dy;   // cell we land on
    if (!inside(lx, ly)) return "💥 can't jump out of the field!";
    const over = grid[my][mx];
    if (over === "T") return "🌳 the tree is too tall to jump over!";
    if (over === "D") return "🚪 the door is too tall to jump over!";
    const land = grid[ly][lx];
    if (land === "#" || land === "T" || land === "D") return "💥 can't land there!";
    leaveTrail();
    pos = { x: lx, y: ly };
    hero.classList.remove("jumping");
    hero.offsetHeight; // restart the hop animation
    hero.classList.add("jumping");
    drawHero();
    if (land === "~") return "splash";
    pickUp();
    return null;
  }

  // ---------- running ----------
  function reset() {
    runId++;
    running = false;
    finished = false;
    startBtn.disabled = false;
    resultBox.className = "";
    resultBox.innerHTML = "";
    buildLevel();
    pos = { ...start };
    coinsLeft = coinsTotal;
    hasKey = false;
    updateStatus();
    hero.textContent = "🤖";
    hero.classList.remove("jumping");
    hero.style.transition = "none";
    drawHero();
    hero.offsetHeight; // apply the jump to start instantly, without animating
    hero.style.transition = "";
    commands.forEach((c) => {
      c.line.className = "cmd";
      c.line.textContent = c.label;
    });
  }

  async function run() {
    if (running) return;
    if (finished) reset(); // pressing Start after a finished run starts over
    running = true;
    startBtn.disabled = true;
    const myRun = runId;
    const stopped = () => myRun !== runId;
    let fell = false;

    for (const cmd of commands) {
      cmd.line.className = "cmd running";
      let problem = null;
      if (cmd.type === "move") {
        for (let i = 0; i < cmd.steps && !problem; i++) {
          problem = walk(cmd.dx, cmd.dy);
          await sleep(STEP_DELAY);
          if (stopped()) return;
        }
      } else {
        problem = jump(cmd.dx, cmd.dy);
        await sleep(problem ? STEP_DELAY : JUMP_DELAY);
        hero.classList.remove("jumping");
        if (stopped()) return;
      }

      if (problem === "splash") {
        fell = true;
        hero.textContent = "💦";
        cmd.line.textContent += "  💦 splash!";
        cmd.line.className = "cmd warn";
        break;
      }
      if (problem) {
        cmd.line.textContent += "  " + problem;
        cmd.line.className = "cmd warn";
      } else {
        cmd.line.className = "cmd done";
      }
      await sleep(150);
      if (stopped()) return;
    }

    running = false;
    finished = true;
    startBtn.disabled = false;
    showResult(fell);
  }

  function showResult(fell) {
    const onStar = pos.x === star.x && pos.y === star.y;
    const coinsMsg = coinsLeft === 1 ? "1 coin" : `${coinsLeft} coins`;

    if (fell) {
      resultBox.className = "miss";
      resultBox.textContent = "💦 Oh no, the robot fell into the water! Change your program and try again.";
      return;
    }
    if (onStar && coinsLeft === 0) {
      $("target").classList.add("reached");
      resultBox.className = "win";
      resultBox.textContent = "🎉 Level solved!";
      if (!solved.includes(levelIndex)) {
        solved.push(levelIndex);
        save("solved", solved);
        fillLevelSelect();
      }
      if (levelIndex + 1 < LEVELS.length) {
        const next = document.createElement("button");
        next.textContent = "Next level ▶";
        next.onclick = () => setLevel(levelIndex + 1);
        resultBox.appendChild(document.createElement("br"));
        resultBox.appendChild(next);
      } else {
        resultBox.textContent += " You finished ALL the levels! 🏆";
      }
      return;
    }
    resultBox.className = "miss";
    if (onStar) {
      resultBox.textContent = `You reached the star, but there's still ${coinsMsg} to collect!`;
      return;
    }
    const dx = star.x - pos.x, dy = star.y - pos.y;
    const hints = [];
    if (dx > 0) hints.push(`${dx} right`);
    if (dx < 0) hints.push(`${-dx} left`);
    if (dy > 0) hints.push(`${dy} down`);
    if (dy < 0) hints.push(`${-dy} up`);
    resultBox.textContent = `Almost! The star is ${hints.join(" and ")} from the robot.`;
    if (coinsLeft > 0) resultBox.textContent += ` And ${coinsMsg} still to collect.`;
  }

  function setLevel(i) {
    levelIndex = Math.max(0, Math.min(LEVELS.length - 1, Number(i) || 0));
    save("level", levelIndex);
    levelSelect.value = levelIndex;
    reset();
  }

  // Show mistakes in program.js (typos and so on) on the page.
  window.addEventListener("error", (e) => {
    showError(`${e.message}\n(line ${e.lineno} in ${(e.filename || "").split("/").pop()})`);
  });

  startBtn.addEventListener("click", run);
  $("reset").addEventListener("click", reset);
  levelSelect.addEventListener("change", () => setLevel(levelSelect.value));

  function init() {
    levelIndex = loadSaved("level", 0);
    if (!LEVELS[levelIndex]) levelIndex = 0;
    fillLevelSelect();
    reset();
  }

  return { addMove, addJump, init };
})();

// ===== Commands for program.js =====
function moveRight(steps) { Engine.addMove("moveRight", 1, 0, steps); }
function moveLeft(steps)  { Engine.addMove("moveLeft", -1, 0, steps); }
function moveUp(steps)    { Engine.addMove("moveUp", 0, -1, steps); }
function moveDown(steps)  { Engine.addMove("moveDown", 0, 1, steps); }

function jumpRight() { Engine.addJump("jumpRight", 1, 0, arguments.length); }
function jumpLeft()  { Engine.addJump("jumpLeft", -1, 0, arguments.length); }
function jumpUp()    { Engine.addJump("jumpUp", 0, -1, arguments.length); }
function jumpDown()  { Engine.addJump("jumpDown", 0, 1, arguments.length); }
