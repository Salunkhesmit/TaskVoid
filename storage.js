const TV_DATE = {
  key(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },
  today() { return this.key(); }
};

function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const TV_PRIORITIES = ["low", "medium", "high"];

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
        completed: !!t.completed, completedAt: t.completedAt || null,
        createdAt: t.createdAt || new Date().toISOString()
      });
      addedTasks++;
    }
    for (const s of data.sessions) {
      if (!s || typeof s.id !== "string" || sessionIds.has(s.id) || isNaN(Date.parse(s.date))) continue;
      sessions.push({ id: s.id, date: s.date, minutes: Math.max(0, Number(s.minutes) || 0) });
      addedSessions++;
    }
    this.saveTasks(tasks); this.saveSessions(sessions);
    return { tasks: addedTasks, sessions: addedSessions };
  }
};
