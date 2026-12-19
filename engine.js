// ===== Core engine =====
// When Start is pressed, the program from the editor runs. Commands like
// moveRight(5) or jumpRight() don't move the robot right away; they add
// commands to a list. The list is then played back one step at a time on the
// chosen level (levels.js), highlighting each command's line in the editor.

const Engine = (() => {
  const CELL = 44;          // cell size in pixels
  const STEP_DELAY = 180;   // ms per step; lower is faster
  const JUMP_DELAY = 420;   // ms per jump
  const MAX_COMMANDS = 500; // stops loops that never end

  const TILE_EMOJI = { "#": "🪨", T: "🌳", c: "🪙" };

  // Keys and doors come in coloured pairs. A key opens only the door of its
  // colour, and it's used up when the door opens.
  const KEY_DOORS = [
    { key: "k", door: "D", color: "red", dot: "🔴" },
    { key: "b", door: "B", color: "blue", dot: "🔵" },
    { key: "y", door: "Y", color: "yellow", dot: "🟡" },
    { key: "p", door: "P", color: "purple", dot: "🟣" },
  ];
  const keyPair = (ch) => KEY_DOORS.find((p) => p.key === ch);
  const doorPair = (ch) => KEY_DOORS.find((p) => p.door === ch);
  const isSolid = (ch) => ch === "#" || ch === "T" || !!doorPair(ch);

  const commands = [];

  // Level state. A level key is a number for the built-in levels (levels.js)
  // and "c<id>" for levels made in the level builder.
  let levelKey = 0;
  let grid = [];       // grid[y][x] = map character
  let tiles = {};      // "x,y" -> tile element, so it can be removed later
  let start, star, pos;
  let coinsTotal = 0, coinsLeft = 0;
  const keys = new Set(); // colours of the keys the robot is carrying

  // Run state
  let running = false;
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
  let customLevels = loadSaved("custom", []); // [{ id, title, text, map }]

  const isCustom = (key) => typeof key === "string";
  function getLevel(key) {
    return isCustom(key) ? customLevels.find((l) => "c" + l.id === key) : LEVELS[key];
  }
  // Turn a saved or <select> value into a valid level key.
  function toKey(value) {
    if (typeof value === "string" && value.startsWith("c")) {
      return getLevel(value) ? value : 0;
    }
    const i = Number(value);
    return Number.isInteger(i) && LEVELS[i] ? i : 0;
  }
  function levelName(key) {
    return isCustom(key) ? `🛠 ${getLevel(key).title}` : `Level ${key + 1}: ${LEVELS[key].title}`;
  }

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
    if (keys.size) {
      parts.push("Keys: " + KEY_DOORS.filter((p) => keys.has(p.color)).map((p) => p.dot + "🔑").join(" "));
    }
    statusBox.textContent = parts.join("    ");
  }

  function fillLevelSelect() {
    levelSelect.innerHTML = "";
    const group = (label, keys) => {
      if (!keys.length) return;
      const g = document.createElement("optgroup");
      g.label = label;
      for (const key of keys) {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = `${solved.includes(key) ? "✅" : "⬜"} ${levelName(key)}`;
        g.appendChild(opt);
      }
      levelSelect.appendChild(g);
    };
    group("Levels", LEVELS.map((_, i) => i));
    group("My levels", customLevels.map((l) => "c" + l.id));
    levelSelect.value = levelKey;
  }

  function showLevelInfo(key, lvl) {
    $("level-title").textContent = key === null ? lvl.title : levelName(key);
    $("level-text").textContent = lvl.text || "A level made by you! Bring the robot to the star.";
    $("level-commands").textContent = lvl.commands ? "Commands: " + lvl.commands.join(", ") : "";
  }

  // Build the field from a level's map.
  function buildLevel(lvl) {
    const rows = lvl.map.length;
    const cols = lvl.map[0].length;

    field.querySelectorAll(".tile").forEach((t) => t.remove());
    field.style.width = cols * CELL + "px";
    field.style.height = rows * CELL + "px";
    field.style.backgroundSize = `${CELL}px ${CELL}px`;

    grid = lvl.map.map((row) => [...row]);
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
        } else if (keyPair(ch)) {
          tiles[x + "," + y] = makeTile(x, y, "thing pair-" + keyPair(ch).color, "🔑");
        } else if (doorPair(ch)) {
          tiles[x + "," + y] = makeTile(x, y, "thing pair-" + doorPair(ch).color, "🚪");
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

  function showError(msg, codeLine) {
    errorBox.textContent = "😕 " + msg + (codeLine ? `\n(line ${codeLine})` : "");
    errorBox.style.display = "block";
    Editor.markLine(codeLine, "line-error");
  }

  function hideError() {
    errorBox.textContent = "";
    errorBox.style.display = "none";
  }

  // ---------- program commands ----------
  // Which line of the editor is calling us right now? The program runs with
  // the name "program.js", so we can find its line in the call stack.
  function callerLine(err = new Error()) {
    const m = /program\.js:(\d+)/.exec(err.stack || "");
    return m ? Number(m[1]) : null;
  }

  function addCommand(cmd) {
    if (commands.length >= MAX_COMMANDS) {
      throw new Error(`Too many commands (more than ${MAX_COMMANDS}). Is there a loop that never stops?`);
    }
    const line = document.createElement("div");
    line.className = "cmd";
    line.textContent = cmd.label;
    log.appendChild(line);
    commands.push({ ...cmd, line, codeLine: callerLine() });
  }

  function addMove(name, dx, dy, steps) {
    if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 0) {
      throw new Error(`${name}(${steps === undefined ? "" : steps}): put a whole number in the brackets, like ${name}(5)`);
    }
    addCommand({ type: "move", dx, dy, steps, label: `${name}(${steps})` });
  }

  function addJump(name, dx, dy, argCount) {
    if (argCount > 0) {
      throw new Error(`${name}() doesn't need a number. A jump always goes over one cell.`);
    }
    addCommand({ type: "jump", dx, dy, label: `${name}()` });
  }

  // Run the code from the editor to build the command list.
  // Returns false if the code has a mistake.
  function compile() {
    commands.length = 0;
    log.innerHTML = "";
    hideError();
    const code = Editor.getValue();
    try {
      // Wrapped in a function so `let i` can be used again on the next run.
      // Everything stays on line 1 so the line numbers match the editor.
      (0, eval)("(function(){" + code + "\n})()\n//# sourceURL=program.js");
    } catch (e) {
      showError(friendlyError(e), callerLine(e) ?? e.lineNumber);
      return false;
    }
    return true;
  }

  function friendlyError(e) {
    const m = /^(\w+) is not defined$/.exec(e.message);
    if (m) return `I don't know "${m[1]}". Check the spelling (big and small letters matter!).`;
    if (e instanceof SyntaxError) return `Something is written wrong: ${e.message}. Check your brackets ( ) { } and semicolons.`;
    return e.message;
  }

  // ---------- rules ----------
  const inside = (x, y) => y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;

  // Pick up whatever is on the robot's cell.
  function pickUp() {
    const ch = grid[pos.y][pos.x];
    if (ch === "c") { coinsLeft--; removeThing(pos.x, pos.y); }
    const pair = keyPair(ch);
    if (pair) { keys.add(pair.color); removeThing(pos.x, pos.y); }
    updateStatus();
  }

  // Try to walk one cell. Returns a problem message, "splash", or null if OK.
  function walk(dx, dy) {
    const nx = pos.x + dx, ny = pos.y + dy;
    if (!inside(nx, ny)) return "💥 edge of the field!";
    const ch = grid[ny][nx];
    if (ch === "#") return "💥 bumped into a rock!";
    if (ch === "T") return "💥 bumped into a tree!";
    const door = doorPair(ch);
    if (door) {
      if (!keys.has(door.color)) return `🔒 the ${door.color} door needs the ${door.color} key!`;
      keys.delete(door.color); // the key opens the door and is used up
      removeThing(nx, ny);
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
    if (doorPair(over)) return "🚪 the door is too tall to jump over!";
    const land = grid[ly][lx];
    if (isSolid(land)) return "💥 can't land there!";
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
  // Stop any run and put everything back to the start of the level.
  // `preview` is used by the level builder to show a level being made.
  function reset(preview) {
    runId++;
    running = false;
    startBtn.disabled = false;
    resultBox.className = "";
    resultBox.innerHTML = "";
    const lvl = preview || getLevel(levelKey);
    showLevelInfo(preview ? null : levelKey, lvl);
    buildLevel(lvl);
    pos = { ...start };
    coinsLeft = coinsTotal;
    keys.clear();
    updateStatus();
    hero.textContent = "🤖";
    hero.classList.remove("jumping");
    hero.style.transition = "none";
    drawHero();
    hero.offsetHeight; // apply the jump to start instantly, without animating
    hero.style.transition = "";
    Editor.clearMarks();
    Editor.setReadOnly(false);
    hideError();
    commands.length = 0;
    log.innerHTML = '<div class="cmd">Press ▶ Start (or Ctrl+Enter) to run your program.</div>';
  }

  async function run() {
    if (running) return;
    reset();
    if (!compile()) return;
    if (commands.length === 0) {
      log.innerHTML = '<div class="cmd">Your program has no commands yet. Try typing moveRight(3);</div>';
      return;
    }
    running = true;
    startBtn.disabled = true;
    Editor.setReadOnly(true);
    const myRun = runId;
    const stopped = () => myRun !== runId;
    let fell = false;

    for (const cmd of commands) {
      cmd.line.className = "cmd running";
      const runningMark = Editor.markLine(cmd.codeLine, "line-running");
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

      Editor.unmark(runningMark);
      if (problem === "splash") {
        fell = true;
        hero.textContent = "💦";
        cmd.line.textContent += "  💦 splash!";
        cmd.line.className = "cmd warn";
        Editor.markLine(cmd.codeLine, "line-warn");
        break;
      }
      if (problem) {
        cmd.line.textContent += "  " + problem;
        cmd.line.className = "cmd warn";
        Editor.markLine(cmd.codeLine, "line-warn");
      } else {
        cmd.line.className = "cmd done";
      }
      await sleep(150);
      if (stopped()) return;
    }

    running = false;
    startBtn.disabled = false;
    Editor.setReadOnly(false);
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
      if (!solved.includes(levelKey)) {
        solved.push(levelKey);
        save("solved", solved);
        fillLevelSelect();
      }
      if (isCustom(levelKey)) return;
      if (levelKey + 1 < LEVELS.length) {
        const next = document.createElement("button");
        next.textContent = "Next level ▶";
        next.onclick = () => setLevel(levelKey + 1);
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

  // Each level keeps its own program, saved in the browser.
  function starterCode(key) {
    return `// ${levelName(key)}\n// Write your commands below, then press Start (or Ctrl+Enter).\n\n`;
  }

  let levelChangeHandler = () => {};

  function setLevel(value) {
    levelKey = toKey(value);
    save("level", levelKey);
    levelSelect.value = levelKey;
    reset();
    Editor.setValue(loadSaved("code." + levelKey, null) ?? starterCode(levelKey));
    Editor.focus();
    levelChangeHandler(levelKey);
  }

  // ---------- levels made in the level builder ----------
  // Save a level ({ id?, title, text, map }) and return its key.
  function saveCustom(level) {
    const id = level.id || Date.now().toString(36);
    const entry = { id, title: level.title, text: level.text, map: level.map };
    const i = customLevels.findIndex((l) => l.id === id);
    if (i >= 0) customLevels[i] = entry;
    else customLevels.push(entry);
    save("custom", customLevels);
    // A changed level has to be solved again.
    solved = solved.filter((k) => k !== "c" + id);
    save("solved", solved);
    fillLevelSelect();
    return "c" + id;
  }

  function deleteCustom(key) {
    customLevels = customLevels.filter((l) => "c" + l.id !== key);
    save("custom", customLevels);
    solved = solved.filter((k) => k !== key);
    save("solved", solved);
    try { localStorage.removeItem("robot.code." + key); } catch {}
    fillLevelSelect();
  }

  startBtn.addEventListener("click", run);
  $("reset").addEventListener("click", () => reset());
  levelSelect.addEventListener("change", () => setLevel(levelSelect.value));
  Editor.onRun(run);
  Editor.onChange(() => save("code." + levelKey, Editor.getValue()));

  function init() {
    fillLevelSelect();
    setLevel(loadSaved("level", 0));
  }

  return {
    CELL, KEY_DOORS, addMove, addJump, init, setLevel, getLevel, isCustom, saveCustom, deleteCustom,
    currentKey: () => levelKey,
    preview: (level) => reset(level),
    onLevelChange(fn) { levelChangeHandler = fn; },
  };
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
