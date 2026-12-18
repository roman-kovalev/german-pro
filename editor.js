// ===== Code editor =====
// Uses CodeMirror (loaded from the internet in index.html). Without internet
// it falls back to a plain text box, so the game still works.

const Editor = (() => {
  const host = document.getElementById("editor");
  let cm = null;
  let textarea = null;
  let marks = [];
  let runHandler = () => {};
  let changeHandler = () => {};

  // Autocomplete list. `back` = how far to move the cursor back after
  // inserting, so it lands inside the brackets.
  const SUGGESTIONS = [
    { label: "moveRight(n)", text: "moveRight();", back: 2 },
    { label: "moveLeft(n)", text: "moveLeft();", back: 2 },
    { label: "moveUp(n)", text: "moveUp();", back: 2 },
    { label: "moveDown(n)", text: "moveDown();", back: 2 },
    { label: "jumpRight()", text: "jumpRight();", back: 0 },
    { label: "jumpLeft()", text: "jumpLeft();", back: 0 },
    { label: "jumpUp()", text: "jumpUp();", back: 0 },
    { label: "jumpDown()", text: "jumpDown();", back: 0 },
    { label: "for (repeat)", text: "for (let i = 0; i < 3; i++) {\n  \n}", cursor: [1, 2] },
  ];

  function commandHint(cm) {
    const cur = cm.getCursor();
    const token = cm.getTokenAt(cur);
    if (token.type === "comment" || token.type === "string") return null;
    const word = /^\w+$/.test(token.string) ? token.string.slice(0, cur.ch - token.start) : "";
    if (!word) return null;
    const from = CodeMirror.Pos(cur.line, token.start);
    const to = CodeMirror.Pos(cur.line, token.end);
    const list = SUGGESTIONS
      .filter((s) => s.label.toLowerCase().startsWith(word.toLowerCase()))
      .map((s) => ({
        displayText: s.label,
        text: s.text,
        hint(cm) {
          cm.replaceRange(s.text, from, to);
          if (s.cursor) cm.setCursor(from.line + s.cursor[0], s.cursor[1] + from.ch);
          else cm.setCursor(from.line, from.ch + s.text.length - s.back);
        },
      }));
    return list.length ? { list, from, to } : null;
  }

  if (window.CodeMirror) {
    cm = CodeMirror(host, {
      mode: "javascript",
      theme: "dracula",
      lineNumbers: true,
      indentUnit: 2,
      tabSize: 2,
      autoCloseBrackets: true,
      matchBrackets: true,
      styleActiveLine: true,
      extraKeys: {
        "Ctrl-Space": (cm) => cm.showHint({ hint: commandHint, completeSingle: false }),
        "Ctrl-Enter": () => runHandler(),
        "Cmd-Enter": () => runHandler(),
        Tab: (cm) => cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("  "),
      },
    });
    // Show suggestions while typing a word.
    cm.on("inputRead", (cm, change) => {
      if (/^[a-zA-Z]$/.test(change.text[0])) {
        cm.showHint({ hint: commandHint, completeSingle: false });
      }
    });
    cm.on("change", () => changeHandler());
  } else {
    textarea = document.createElement("textarea");
    textarea.spellcheck = false;
    textarea.className = "plain-editor";
    host.appendChild(textarea);
    textarea.addEventListener("input", () => changeHandler());
    textarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runHandler(); }
      if (e.key === "Tab") {
        e.preventDefault();
        textarea.setRangeText("  ", textarea.selectionStart, textarea.selectionEnd, "end");
      }
    });
  }

  return {
    getValue: () => (cm ? cm.getValue() : textarea.value),
    setValue(text) {
      if (cm) { cm.setValue(text); cm.clearHistory(); cm.setCursor(cm.lineCount(), 0); }
      else textarea.value = text;
    },
    setReadOnly(on) {
      if (cm) cm.setOption("readOnly", on);
      else textarea.readOnly = on;
    },
    focus: () => (cm ? cm.focus() : textarea.focus()),
    // Colour a line (1-based) — used to show which command is running.
    markLine(line, cls) {
      if (!cm || !line) return null;
      const handle = cm.addLineClass(line - 1, "background", cls);
      marks.push([handle, cls]);
      return [handle, cls];
    },
    unmark(mark) {
      if (!cm || !mark) return;
      cm.removeLineClass(mark[0], "background", mark[1]);
    },
    clearMarks() {
      if (cm) marks.forEach(([h, cls]) => cm.removeLineClass(h, "background", cls));
      marks = [];
    },
    onRun(fn) { runHandler = fn; },
    onChange(fn) { changeHandler = fn; },
  };
})();
