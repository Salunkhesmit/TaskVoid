document.addEventListener("DOMContentLoaded", () => {
  if (!document.querySelector("[data-task-list]")) return;
  let filter = "all";
  const list = document.querySelector("[data-task-list]");
  const form = document.querySelector("#taskForm");
  document.body.appendChild(document.querySelector("#taskModal"));
  const modal = bootstrap.Modal.getOrCreateInstance(document.querySelector("#taskModal"));
  const taskId = document.querySelector("#taskId");
  const title = document.querySelector("#taskTitle");
  const category = document.querySelector("#taskCategory");
  const priority = document.querySelector("#taskPriority");
  const due = document.querySelector("#taskDue");
  const recur = document.querySelector("#taskRecur");
  const subsEl = document.querySelector("#taskSubtasks");
  const search = document.querySelector("#taskSearch");
  const sortSel = document.querySelector("#taskSort");
  // One subtask per line; keeps "done" state for lines whose text didn't change.
  const parseSubtasks = (text, prev) => text.split("\n").map(l => l.trim()).filter(Boolean).slice(0, 30).map(l => {
    const old = prev.find(x => x.text === l);
    return { id: old?.id || crypto.randomUUID(), text: l.slice(0, 120), done: old?.done || false };
  });
  const PRI = { high: 0, medium: 1, low: 2 };

  if (sortSel) sortSel.value = TV_STORE.get("taskSort", "newest");

  const sorters = {
    newest: () => 0, // stored order is already newest-first
    due: (a, b) => (a.due || "9999").localeCompare(b.due || "9999"),
    priority: (a, b) => (PRI[a.priority] ?? 1) - (PRI[b.priority] ?? 1)
  };

  const render = () => {
    const tasks = TV_STORE.tasks();
    const today = TV_DATE.today();
    const focusMap = TV_STATS.focusByTask();
    const query = (search?.value || "").toLowerCase().trim();
    const visible = tasks
      .filter(t => (filter === "all" || (filter === "pending" && !t.completed) || (filter === "completed" && t.completed)) &&
        `${t.title} ${t.category}`.toLowerCase().includes(query))
      .sort((a, b) => (a.completed - b.completed) || (sorters[sortSel?.value] || sorters.newest)(a, b));

    if (!visible.length) {
      list.innerHTML = `<div class="empty-state"><i class="fa-regular fa-clipboard d-block"></i>${tasks.length ? "No tasks match this view." : "No tasks here yet. Add a task to get started."}</div>`;
    } else {
      list.innerHTML = visible.map(t => {
        const overdue = t.due && t.due < today && !t.completed;
        const dueToday = t.due === today && !t.completed;
        const dueText = !t.due ? "· No deadline"
          : overdue ? `· <span class="overdue">Overdue ${escapeHTML(t.due)}</span>`
          : dueToday ? `· <span class="due-today">Due today</span>`
          : `· Due ${escapeHTML(t.due)}`;
        const pri = TV_PRIORITIES.includes(t.priority) ? t.priority : "medium";
        const subs = t.subtasks || [];
        const subDone = subs.filter(x => x.done).length;
        const focusMin = focusMap[t.id] || 0;
        const chips = [
          subs.length ? `<span class="chip" title="Subtasks done">☑ ${subDone}/${subs.length}</span>` : "",
          t.recur && t.recur !== "none" ? `<span class="chip" title="Repeats ${escapeHTML(t.recur)}"><i class="fa-solid fa-repeat"></i> ${escapeHTML(t.recur)}</span>` : "",
          focusMin ? `<span class="chip" title="Focus time on this task"><i class="fa-regular fa-clock"></i> ${focusMin} min</span>` : ""
        ].join("");
        const subHTML = subs.length ? `<div class="subtask-list">${subs.map(x => `
          <label class="subtask-item ${x.done ? "done" : ""}"><input type="checkbox" data-sub="${escapeHTML(t.id)}" data-sub-id="${escapeHTML(x.id)}" ${x.done ? "checked" : ""}><span>${escapeHTML(x.text)}</span></label>`).join("")}</div>` : "";
        return `
      <div class="task-row fade-in ${overdue ? "is-overdue" : ""}">
        <input class="task-check" type="checkbox" data-complete="${escapeHTML(t.id)}" ${t.completed ? "checked" : ""} aria-label="Mark task complete">
        <div class="task-main"><div class="task-title ${t.completed ? "done" : ""}">${escapeHTML(t.title)}</div>
          <div class="task-meta">${escapeHTML(t.category || "General")} ${dueText}${chips}</div>${subHTML}</div>
        <span class="priority priority-${pri}">${pri.toUpperCase()}</span>
        <button class="icon-button" data-edit="${escapeHTML(t.id)}" aria-label="Edit task"><i class="fa-solid fa-pen"></i></button>
        <button class="icon-button" data-delete="${escapeHTML(t.id)}" aria-label="Delete task"><i class="fa-solid fa-trash"></i></button>
      </div>`;
      }).join("");
    }
    document.querySelector("[data-task-count]").textContent = `${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
  };

  document.querySelectorAll("[data-filter]").forEach(btn => btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(b => b.classList.toggle("active", b === btn));
    render();
  }));
  search?.addEventListener("input", render);
  sortSel?.addEventListener("change", () => { TV_STORE.set("taskSort", sortSel.value); render(); });

  list.addEventListener("click", e => {
    const target = e.target.closest("[data-delete],[data-edit]"); if (!target) return;
    const tasks = TV_STORE.tasks();
    const id = target.dataset.delete || target.dataset.edit;
    const idx = tasks.findIndex(t => t.id === id);
    if (idx < 0) return;
    const task = tasks[idx];
    if (target.dataset.delete) {
      tasks.splice(idx, 1);
      TV_STORE.saveTasks(tasks);
      render();
      TV_UI.toast("Task deleted", {
        label: "Undo",
        onClick() {
          const cur = TV_STORE.tasks();
          if (!cur.some(t => t.id === task.id)) { cur.splice(Math.min(idx, cur.length), 0, task); TV_STORE.saveTasks(cur); render(); }
        }
      });
    } else {
      taskId.value = task.id; title.value = task.title; category.value = task.category;
      priority.value = task.priority; due.value = task.due || "";
      recur.value = task.recur || "none";
      subsEl.value = (task.subtasks || []).map(x => x.text).join("\n");
      document.querySelector("#taskModalTitle").textContent = "Edit task";
      modal.show();
    }
  });

  list.addEventListener("change", e => {
    const tasks = TV_STORE.tasks();
    if (e.target.dataset.sub) {
      const task = tasks.find(t => t.id === e.target.dataset.sub);
      const sub = task?.subtasks?.find(x => x.id === e.target.dataset.subId);
      if (sub) { sub.done = e.target.checked; TV_STORE.saveTasks(tasks); render(); }
      return;
    }
    const id = e.target.dataset.complete; if (!id) return;
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = e.target.checked;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    let msg = "";
    // Repeating task: when completed, create the next occurrence (once per task)
    if (task.completed && task.recur && task.recur !== "none" && !task.spawnedNext) {
      task.spawnedNext = true;
      const nextDue = TV_DATE.next(task.due, task.recur);
      tasks.unshift({
        id: crypto.randomUUID(), title: task.title, category: task.category, priority: task.priority,
        due: nextDue, recur: task.recur, completed: false, completedAt: null, createdAt: new Date().toISOString(),
        subtasks: (task.subtasks || []).map(x => ({ id: crypto.randomUUID(), text: x.text, done: false }))
      });
      msg = `Next ${task.recur} task created for ${nextDue}`;
    }
    TV_STORE.saveTasks(tasks); render();
    if (msg) TV_UI.toast(msg);
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    const text = title.value.trim();
    if (!text) { title.focus(); return; }
    const tasks = TV_STORE.tasks();
    const existing = tasks.find(t => t.id === taskId.value);
    const record = {
      id: taskId.value || crypto.randomUUID(), title: text, category: category.value, priority: priority.value, due: due.value,
      recur: recur.value, subtasks: parseSubtasks(subsEl.value, existing?.subtasks || []),
      completed: existing?.completed || false, completedAt: existing?.completedAt || null,
      spawnedNext: existing?.spawnedNext || false,
      createdAt: existing?.createdAt || new Date().toISOString()
    };
    if (existing) Object.assign(existing, record); else tasks.unshift(record);
    TV_STORE.saveTasks(tasks);
    form.reset(); taskId.value = "";
    document.querySelector("#taskModalTitle").textContent = "Add task";
    modal.hide(); render();
  });

  document.querySelectorAll("[data-open-task-modal]").forEach(btn => btn.addEventListener("click", () => {
    form.reset(); taskId.value = "";
    document.querySelector("#taskModalTitle").textContent = "Add task";
    modal.show();
  }));
  if (location.hash === "#new") { history.replaceState(null, "", location.pathname); document.querySelector("[data-open-task-modal]").click(); }
  document.querySelector("#taskModal").addEventListener("shown.bs.modal", () => title.focus());

  /* ---- Backup / restore ---- */
  document.querySelector("[data-export]")?.addEventListener("click", () => {
    const blob = new Blob([TV_STORE.exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `taskvoid-backup-${TV_DATE.today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const importInput = document.querySelector("#importFile");
  document.querySelector("[data-import]")?.addEventListener("click", () => importInput.click());
  importInput?.addEventListener("change", async () => {
    const file = importInput.files[0]; if (!file) return;
    try {
      const res = TV_STORE.importData(await file.text());
      TV_UI.toast(`Imported ${res.tasks} task(s) and ${res.sessions} session(s)`);
      render();
    } catch (err) { TV_UI.toast("Import failed: " + err.message); }
    importInput.value = "";
  });

  render();
});
