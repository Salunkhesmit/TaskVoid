const TV_DATE = {
  // Local YYYY-MM-DD (toISOString() gives the UTC date, which is wrong near midnight)
  key(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },
  today() { return this.key(); },
  parse(key) { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); },
  // Next due date for a recurring task (daily / weekly / monthly). Monthly clamps to month end.
  next(key, recur) {
    const d = this.parse(key || this.today());
    if (recur === "daily") d.setDate(d.getDate() + 1);
    else if (recur === "weekly") d.setDate(d.getDate() + 7);
    else if (recur === "monthly") {
      const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
    return this.key(d);
  }
};

function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const TV_PRIORITIES = ["low", "medium", "high"];
const TV_RECUR = ["none", "daily", "weekly", "monthly"];

function tvCleanSubtasks(list) {
  return (Array.isArray(list) ? list : []).filter(x => x && typeof x.text === "string" && x.text.trim())
    .slice(0, 30).map(x => ({ id: String(x.id || crypto.randomUUID()), text: x.text.trim().slice(0, 120), done: !!x.done }));
}

/* Streak */
const TV_STATS = {
  activeDays() {
    const days = new Set();
    TV_STORE.sessions().forEach(s => { if (!isNaN(Date.parse(s.date))) days.add(TV_DATE.key(new Date(s.date))); });
    TV_STORE.tasks().forEach(t => { if (t.completed && t.completedAt && !isNaN(Date.parse(t.completedAt))) days.add(TV_DATE.key(new Date(t.completedAt))); });
    return days;
  },
  streak() {
    const days = this.activeDays(); const d = new Date(); d.setHours(12);
    if (!days.has(TV_DATE.key(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(TV_DATE.key(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  focusByTask() {
    const m = {}; TV_STORE.sessions().forEach(s => { if (s.taskId) m[s.taskId] = (m[s.taskId] || 0) + (Number(s.minutes) || 0); });
    return m;
  }
};

const TV_STORE = {
  get(key, fallback = null) {
    try { const raw = localStorage.getItem(`taskvoid_${key}`); return raw === null ? fallback : JSON.parse(raw); }
    catch (e) { console.warn("TASKVOID storage read failed", e); return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`taskvoid_${key}`, JSON.stringify(value)); return true; }
    catch (e) { console.warn("TASKVOID storage write failed", e); return false; }
  },
  remove(key) { try { localStorage.removeItem(`taskvoid_${key}`); } catch (e) {} },
  tasks() { return this.get("tasks", []); },
  saveTasks(tasks) { this.set("tasks", tasks); },
  sessions() { return this.get("sessions", []); },
  saveSessions(sessions) { this.set("sessions", sessions); },

  /* Backup / restore */
  exportData() {
    return JSON.stringify({
      app: "taskvoid", version: 1, exportedAt: new Date().toISOString(),
      tasks: this.tasks(), sessions: this.sessions()
    }, null, 2);
  },

  importData(text) {
    const data = JSON.parse(text);
    if (!data || data.app !== "taskvoid" || !Array.isArray(data.tasks) || !Array.isArray(data.sessions))
      throw new Error("Not a TASKVOID backup file");
    const tasks = this.tasks(), sessions = this.sessions();
    const taskIds = new Set(tasks.map(t => t.id)), sessionIds = new Set(sessions.map(s => s.id));
    let addedTasks = 0, addedSessions = 0;
    for (const t of data.tasks) {
      if (!t || typeof t.id !== "string" || typeof t.title !== "string" || taskIds.has(t.id)) continue;
      tasks.push({
        id: t.id, title: t.title.slice(0, 140), category: String(t.category || "General").slice(0, 40),
        priority: TV_PRIORITIES.includes(t.priority) ? t.priority : "medium",
        due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || "") ? t.due : "",
        recur: TV_RECUR.includes(t.recur) ? t.recur : "none", subtasks: tvCleanSubtasks(t.subtasks),
        completed: !!t.completed, completedAt: t.completedAt || null,
        createdAt: t.createdAt || new Date().toISOString()
      });
      addedTasks++;
    }
    for (const s of data.sessions) {
      if (!s || typeof s.id !== "string" || sessionIds.has(s.id) || isNaN(Date.parse(s.date))) continue;
      sessions.push({ id: s.id, date: s.date, minutes: Math.max(0, Number(s.minutes) || 0), taskId: typeof s.taskId === "string" ? s.taskId : null });
      addedSessions++;
    }
    this.saveTasks(tasks); this.saveSessions(sessions);
    return { tasks: addedTasks, sessions: addedSessions };
  }
};
