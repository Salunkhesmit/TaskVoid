document.addEventListener("DOMContentLoaded", () => {
  const display = document.querySelector("[data-timer-display]"); if (!display) return;
  const ring = document.querySelector("[data-timer-progress]");
  const startBtn = document.querySelector("[data-start]");
  const modeButtons = document.querySelectorAll("[data-mode]");
  const custom = document.querySelector("#customMinutes");
  const baseTitle = document.title;
  const taskSel = document.querySelector("#focusTask");
  function fillTasks() {
    if (!taskSel) return;
    const pending = TV_STORE.tasks().filter(t => !t.completed);
    const last = TV_STORE.get("focusTaskId", "");
    taskSel.innerHTML = '<option value="">No specific task</option>' +
      pending.map(t => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.title)}</option>`).join("");
    taskSel.value = pending.some(t => t.id === last) ? last : "";
  }
  taskSel?.addEventListener("change", () => TV_STORE.set("focusTaskId", taskSel.value));
  fillTasks();
  const savedFocus = Number(TV_STORE.get("focusMinutes", 25));
  const durations = { focus: savedFocus >= 1 && savedFocus <= 180 ? savedFocus : 25, short: 5, long: 15 };
  if (custom) custom.value = durations.focus;

  let mode = "focus", remaining = durations.focus * 60, total = remaining;
  let endAt = 0, interval = null, running = false;
  const circumference = 2 * Math.PI * 115;
  const format = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const labels = { focus: "Focus session", short: "Short break", long: "Long break" };

  function updateTotals() {
    const s = TV_STORE.sessions();
    const c = document.querySelector("[data-focus-count]"), m = document.querySelector("[data-focus-total]");
    if (c) c.textContent = s.length;
    if (m) m.textContent = s.reduce((n, x) => n + (Number(x.minutes) || 0), 0) + " min";
  }
  function draw() {
    display.textContent = format(remaining);
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference * (1 - remaining / total);
    document.querySelector("[data-timer-label]").textContent = labels[mode];
    document.title = running ? `${format(remaining)} · ${labels[mode]}` : baseTitle;
  }
  function stop() {
    clearInterval(interval); interval = null; running = false;
    startBtn.innerHTML = '<i class="fa-solid fa-play me-2"></i>Start';
  }
  function selectMode(next) {
    stop(); mode = next; remaining = durations[mode] * 60; total = remaining;
    modeButtons.forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
    draw();
  }
  function notify(msg) {
    try { if ("Notification" in window && Notification.permission === "granted") new Notification("TASKVOID", { body: msg }); } catch (e) {}
    TV_UI.toast(msg, null, 8000);
  }
  function finish() {
    const finishedMode = mode;
    if (finishedMode === "focus") {
      const sessions = TV_STORE.sessions();
      sessions.unshift({ id: crypto.randomUUID(), date: new Date().toISOString(), minutes: durations.focus, taskId: taskSel?.value || null });
      TV_STORE.saveSessions(sessions);
      updateTotals();
      notify("Focus session complete. Take a break!");
    } else notify("Break complete. Ready for another session?");
    selectMode(finishedMode === "focus" ? "short" : "focus");
  }
  // Uses a real end timestamp, so background-tab throttling can't make the timer run slow.
  function tick() {
    remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    draw();
    if (remaining <= 0) { stop(); finish(); }
  }

  startBtn.addEventListener("click", () => {
    if (running) { stop(); draw(); return; }
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    running = true;
    endAt = Date.now() + remaining * 1000;
    startBtn.innerHTML = '<i class="fa-solid fa-pause me-2"></i>Pause';
    interval = setInterval(tick, 250);
    draw();
  });
  document.querySelector("[data-reset]").addEventListener("click", () => { stop(); remaining = total; draw(); });
  modeButtons.forEach(b => b.addEventListener("click", () => selectMode(b.dataset.mode)));
  document.querySelector("[data-apply-custom]").addEventListener("click", () => {
    const n = Math.max(1, Math.min(180, Math.round(Number(custom.value)) || 25));
    durations.focus = n; custom.value = n; TV_STORE.set("focusMinutes", n); selectMode("focus");
  });
  document.addEventListener("visibilitychange", () => { if (running) tick(); });

  updateTotals();
  draw();
});
