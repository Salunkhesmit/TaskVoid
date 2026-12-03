document.addEventListener("DOMContentLoaded", () => {
  if (!document.querySelector("[data-task-list]")) return;
  let filter = "all";
  const list = document.querySelector("[data-task-list]");
  const form = document.querySelector("#taskForm");
  const modal = bootstrap.Modal.getOrCreateInstance(document.querySelector("#taskModal"));
  const taskId = document.querySelector("#taskId");
  const title = document.querySelector("#taskTitle");
  const category = document.querySelector("#taskCategory");
  const priority = document.querySelector("#taskPriority");
  const due = document.querySelector("#taskDue");
  const search = document.querySelector("#taskSearch");
  const sortSel = document.querySelector("#taskSort");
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
        return `
      <div class="task-row fade-in ${overdue ? "is-overdue" : ""}">
        <input class="task-check" type="checkbox" data-complete="${escapeHTML(t.id)}" ${t.completed ? "checked" : ""} aria-label="Mark task complete">
        <div class="task-main"><div class="task-title ${t.completed ? "done" : ""}">${escapeHTML(t.title)}</div>
          <div class="task-meta">${escapeHTML(t.category || "General")} ${dueText}</div></div>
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
      document.querySelector("#taskModalTitle").textContent = "Edit task";
      modal.show();
    }
  });

  list.addEventListener("change", e => {
    const id = e.target.dataset.complete; if (!id) return;
    const tasks = TV_STORE.tasks();
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = e.target.checked;
      task.completedAt = task.completed ? new Date().toISOString() : null;
      TV_STORE.saveTasks(tasks); render();
    }
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    const text = title.value.trim();
    if (!text) { title.focus(); return; }
    const tasks = TV_STORE.tasks();
    const existing = tasks.find(t => t.id === taskId.value);
    const record = {
      id: taskId.value || crypto.randomUUID(), title: text, category: category.value, priority: priority.value, due: due.value,
      completed: existing?.completed || false, completedAt: existing?.completedAt || null,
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
  document.querySelector("#taskModal").addEventListener("shown.bs.modal", () => title.focus());

  /* Backup / restore */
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
