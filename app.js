const STORAGE_KEY = "workledger.data.v1";
const FILE_DB_NAME = "workledger.file.v1";
const FILE_STORE_NAME = "handles";
const FILE_HANDLE_KEY = "autosave";
const statuses = ["Pending", "In Progress", "Complete", "Blocked"];
const foldersBase = ["All", "Operations", "Projects", "Personal"];

const $ = (selector) => document.querySelector(selector);
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

const state = {
  tasks: [],
  folders: [...foldersBase],
  activeFolder: "All",
  selectedTaskId: null,
  draftTask: null,
  fileHandle: null,
  fileSavePending: false,
  fileSaveQueued: false,
  filters: {
    search: "",
    status: "all",
    priority: "all"
  }
};

const els = {
  folderList: $("#folderList"),
  board: $("#board"),
  addTaskBtn: $("#addTaskBtn"),
  addFolderBtn: $("#addFolderBtn"),
  exportJsonBtn: $("#exportJsonBtn"),
  connectFileBtn: $("#connectFileBtn"),
  importJsonInput: $("#importJsonInput"),
  sampleBtn: $("#sampleBtn"),
  reportBtn: $("#reportBtn"),
  reportDialog: $("#reportDialog"),
  closeReportBtn: $("#closeReportBtn"),
  printReportBtn: $("#printReportBtn"),
  reportScope: $("#reportScope"),
  reportOutput: $("#reportOutput"),
  activeFolderTitle: $("#activeFolderTitle"),
  detailTitle: $("#detailTitle"),
  saveState: $("#saveState"),
  searchInput: $("#searchInput"),
  statusFilter: $("#statusFilter"),
  priorityFilter: $("#priorityFilter"),
  taskForm: $("#taskForm"),
  saveTaskBtn: $("#saveTaskBtn"),
  cancelDraftBtn: $("#cancelDraftBtn"),
  deleteTaskBtn: $("#deleteTaskBtn"),
  taskFolder: $("#taskFolder"),
  metricTotal: $("#metricTotal"),
  metricProgress: $("#metricProgress"),
  metricSoon: $("#metricSoon"),
  metricOverdue: $("#metricOverdue")
};

const fields = {
  title: $("#taskTitle"),
  details: $("#taskDetails"),
  status: $("#taskStatus"),
  priority: $("#taskPriority"),
  deadline: $("#taskDeadline"),
  owner: $("#taskOwner"),
  folder: $("#taskFolder"),
  tags: $("#taskTags"),
  notes: $("#taskNotes")
};

const requiredElements = [
  els.folderList,
  els.board,
  els.addTaskBtn,
  els.detailTitle,
  els.saveTaskBtn,
  els.cancelDraftBtn,
  ...Object.values(fields)
];

if (requiredElements.some((element) => !element)) {
  throw new Error("WorkLedger could not find the expected page controls. Refresh the browser tab to load the latest HTML.");
}

function defaultFolder() {
  return state.activeFolder !== "All" ? state.activeFolder : state.folders.find((folder) => folder !== "All") || "General";
}

function blankTask(folder = defaultFolder()) {
  return {
    id: uid(),
    title: "",
    details: "",
    status: "Pending",
    priority: "Medium",
    deadline: "",
    owner: "",
    folder,
    tags: [],
    notes: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    order: Date.now()
  };
}

function sampleTasks() {
  const today = new Date();
  const addDays = (days) => {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  };

  return [
    {
      ...blankTask("Operations"),
      title: "Close Q2 vendor security review",
      details: "Collect attestations, validate exceptions, and prepare summary for leadership.",
      status: "In Progress",
      priority: "Critical",
      deadline: addDays(2),
      owner: "Security",
      tags: ["audit", "vendor"],
      notes: "Waiting on two vendors. Escalation drafted.",
      order: 1
    },
    {
      ...blankTask("Projects"),
      title: "Finalize mobile rollout checklist",
      details: "Confirm launch readiness, support coverage, rollback plan, and comms.",
      status: "Pending",
      priority: "High",
      deadline: addDays(6),
      owner: "Product",
      tags: ["launch"],
      notes: "Need QA signoff before publishing.",
      order: 2
    },
    {
      ...blankTask("Personal"),
      title: "Renew professional certification",
      details: "Submit CPE credits and payment confirmation.",
      status: "Blocked",
      priority: "Medium",
      deadline: addDays(-1),
      owner: "Me",
      tags: ["career"],
      notes: "Portal password reset requested.",
      order: 3
    },
    {
      ...blankTask("Operations"),
      title: "Archive completed incident reports",
      details: "Move approved records to the offline evidence archive.",
      status: "Complete",
      priority: "Low",
      deadline: addDays(-3),
      owner: "Ops",
      tags: ["records"],
      notes: "Completed and indexed.",
      order: 4
    }
  ];
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    state.tasks = [];
    state.folders = [...foldersBase];
    return;
  }

  try {
    const parsed = JSON.parse(raw);
    state.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    state.folders = normalizeFolders(parsed.folders);
  } catch {
    state.tasks = [];
    state.folders = [...foldersBase];
  }
}

function dataPayload() {
  return {
    app: "WorkLedger",
    exportedAt: new Date().toISOString(),
    folders: state.folders.filter((folder) => folder !== "All"),
    tasks: state.tasks
  };
}

function normalizeFolders(folders) {
  const fromTasks = state.tasks.map((task) => task.folder).filter(Boolean);
  const normalized = [...new Set(["All", ...(Array.isArray(folders) ? folders : []), ...fromTasks])];
  return normalized.length > 1 ? normalized : ["All", "General"];
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  els.saveState.textContent = "Saving...";
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataPayload(), null, 2));
    writeAutosaveFile();
  }, 120);
}

function setSaveMessage(prefix) {
  els.saveState.textContent = `${prefix} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

async function writeAutosaveFile() {
  if (!state.fileHandle) {
    setSaveMessage("Autosaved in browser");
    return;
  }

  if (state.fileSavePending) {
    state.fileSaveQueued = true;
    return;
  }
  state.fileSavePending = true;
  state.fileSaveQueued = false;
  try {
    const writable = await state.fileHandle.createWritable();
    await writable.write(JSON.stringify(dataPayload(), null, 2));
    await writable.close();
    setSaveMessage("Autosaved to JSON file");
  } catch (error) {
    console.error(error);
    setSaveMessage("Browser autosaved; file needs permission");
  } finally {
    state.fileSavePending = false;
    if (state.fileSaveQueued) writeAutosaveFile();
  }
}

async function connectAutosaveFile() {
  if (!("showSaveFilePicker" in window)) {
    alert("Your browser does not support direct file autosave. Use Chrome or Edge, or continue with Export JSON backups.");
    return;
  }

  try {
    state.fileHandle = await window.showSaveFilePicker({
      suggestedName: "workledger-data.json",
      types: [{
        description: "JSON data",
        accept: { "application/json": [".json"] }
      }]
    });
    const permission = await state.fileHandle.requestPermission({ mode: "readwrite" });
    if (permission !== "granted") {
      state.fileHandle = null;
      alert("File autosave needs permission to write to the selected JSON file.");
      return;
    }
    await storeFileHandle(state.fileHandle);
    await writeAutosaveFile();
    renderFileButton();
  } catch (error) {
    if (error.name !== "AbortError") console.error(error);
  }
}

function renderFileButton() {
  els.connectFileBtn.textContent = state.fileHandle ? "JSON file linked" : "Autosave file";
}

function fileDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FILE_DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(FILE_STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeFileHandle(handle) {
  const db = await fileDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE_NAME, "readwrite");
    tx.objectStore(FILE_STORE_NAME).put(handle, FILE_HANDLE_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function loadFileHandle() {
  if (!("showSaveFilePicker" in window)) return;
  try {
    const db = await fileDb();
    const handle = await new Promise((resolve, reject) => {
      const tx = db.transaction(FILE_STORE_NAME, "readonly");
      const request = tx.objectStore(FILE_STORE_NAME).get(FILE_HANDLE_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!handle) return;
    const permission = await handle.queryPermission({ mode: "readwrite" });
    state.fileHandle = handle;
    renderFileButton();
    if (permission === "granted") await writeAutosaveFile();
    else els.saveState.textContent = "JSON file linked; permission may be requested on next save";
  } catch (error) {
    console.error(error);
  }
}

function filteredTasks() {
  const search = state.filters.search.trim().toLowerCase();
  return state.tasks
    .filter((task) => state.activeFolder === "All" || task.folder === state.activeFolder)
    .filter((task) => state.filters.status === "all" || task.status === state.filters.status)
    .filter((task) => state.filters.priority === "all" || task.priority === state.filters.priority)
    .filter((task) => {
      if (!search) return true;
      return [task.title, task.details, task.owner, task.notes, task.folder, ...(task.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(search);
    })
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

function deadlineState(task) {
  if (!task.deadline || task.status === "Complete") return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${task.deadline}T00:00:00`);
  const diff = Math.ceil((due - today) / 86400000);
  if (diff < 0) return "overdue";
  if (diff <= 3) return "soon";
  return "";
}

function render() {
  state.folders = normalizeFolders(state.folders);
  renderFolders();
  renderFolderOptions();
  renderBoard();
  renderMetrics();
  renderDetails();
  els.activeFolderTitle.textContent = state.activeFolder === "All" ? "All work" : state.activeFolder;
}

function renderFolders() {
  els.folderList.innerHTML = "";
  state.folders.forEach((folder) => {
    const count = folder === "All" ? state.tasks.length : state.tasks.filter((task) => task.folder === folder).length;
    const row = document.createElement("div");
    row.className = `folder-row ${state.activeFolder === folder ? "active" : ""}`;
    row.innerHTML = `
      <button class="folder-item" type="button">
        <span>${escapeHtml(folder)}</span>
        <span class="folder-count">${count}</span>
      </button>
      ${folder !== "All" ? `<button class="folder-delete" type="button" title="Delete ${escapeAttr(folder)}">x</button>` : ""}
    `;
    const button = row.querySelector(".folder-item");
    button.addEventListener("click", () => {
      state.activeFolder = folder;
      render();
    });
    row.addEventListener("dragover", (event) => {
      if (folder === "All") return;
      event.preventDefault();
      row.classList.add("active");
    });
    row.addEventListener("dragleave", () => {
      if (state.activeFolder !== folder) row.classList.remove("active");
    });
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      const id = event.dataTransfer.getData("text/plain");
      const task = state.tasks.find((item) => item.id === id);
      if (!task || folder === "All") return;
      task.folder = folder;
      task.order = Date.now();
      task.updatedAt = new Date().toISOString();
      save();
      render();
    });
    const deleteButton = row.querySelector(".folder-delete");
    if (deleteButton) {
      deleteButton.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteFolder(folder);
      });
    }
    els.folderList.appendChild(row);
  });
}

function renderFolderOptions() {
  els.taskFolder.innerHTML = state.folders
    .filter((folder) => folder !== "All")
    .map((folder) => `<option value="${escapeAttr(folder)}">${escapeHtml(folder)}</option>`)
    .join("");
}

function renderBoard() {
  const tasks = filteredTasks();
  els.board.innerHTML = "";
  statuses.forEach((status) => {
    const column = document.createElement("section");
    column.className = "column";
    column.dataset.status = status;
    const columnTasks = tasks.filter((task) => task.status === status);
    column.innerHTML = `
      <div class="column-head">
        <span>${status}</span>
        <span class="column-count">${columnTasks.length}</span>
      </div>
      <div class="task-list"></div>
    `;
    const list = column.querySelector(".task-list");
    if (!columnTasks.length) {
      list.innerHTML = `<div class="empty-state">No ${status.toLowerCase()} work</div>`;
    } else {
      columnTasks.forEach((task) => list.appendChild(taskCard(task)));
    }
    addDropHandlers(column);
    els.board.appendChild(column);
  });
}

function taskCard(task) {
  const card = document.createElement("article");
  const dueState = deadlineState(task);
  card.className = `task-card ${task.priority} ${state.selectedTaskId === task.id ? "selected" : ""}`;
  card.draggable = true;
  card.dataset.id = task.id;
  const deadlineLabel = task.deadline ? `<span class="pill ${dueState}">${dueState || "Due"} ${formatDate(task.deadline)}</span>` : "";
  const tags = (task.tags || []).slice(0, 3).map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("");
  card.innerHTML = `
    <div class="task-card-head">
      <h3>${escapeHtml(task.title)}</h3>
      <div class="task-card-actions">
        <button class="mini-button edit-task" type="button" data-action="edit" data-id="${escapeAttr(task.id)}" title="Edit item">Edit</button>
        <button class="mini-button delete-task" type="button" data-action="delete" data-id="${escapeAttr(task.id)}" title="Delete item">x</button>
      </div>
    </div>
    <div class="task-meta">
      <span class="pill">${escapeHtml(task.priority)}</span>
      ${deadlineLabel}
      ${task.owner ? `<span class="pill">${escapeHtml(task.owner)}</span>` : ""}
      ${tags}
    </div>
    <p class="task-preview">${escapeHtml(task.details || task.notes || "No details yet.")}</p>
  `;
  card.addEventListener("click", () => {
    state.selectedTaskId = task.id;
    render();
  });
  card.addEventListener("dragstart", (event) => {
    if (event.target.closest("[data-action]")) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("text/plain", task.id);
  });
  return card;
}

function addDropHandlers(column) {
  column.addEventListener("dragover", (event) => {
    event.preventDefault();
    column.classList.add("drag-over");
  });
  column.addEventListener("dragleave", () => column.classList.remove("drag-over"));
  column.addEventListener("drop", (event) => {
    event.preventDefault();
    column.classList.remove("drag-over");
    const id = event.dataTransfer.getData("text/plain");
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    task.status = column.dataset.status;
    task.order = Date.now();
    task.updatedAt = new Date().toISOString();
    save();
    render();
  });
}

function renderMetrics() {
  const visible = state.activeFolder === "All" ? state.tasks : state.tasks.filter((task) => task.folder === state.activeFolder);
  els.metricTotal.textContent = visible.length;
  els.metricProgress.textContent = visible.filter((task) => task.status === "In Progress").length;
  els.metricSoon.textContent = visible.filter((task) => deadlineState(task) === "soon").length;
  els.metricOverdue.textContent = visible.filter((task) => deadlineState(task) === "overdue").length;
}

function renderDetails() {
  const task = state.draftTask || state.tasks.find((item) => item.id === state.selectedTaskId);
  const disabled = !task;
  Object.values(fields).forEach((field) => {
    field.disabled = disabled;
  });
  els.deleteTaskBtn.disabled = disabled;
  els.saveTaskBtn.disabled = disabled;
  els.cancelDraftBtn.disabled = !state.draftTask;
  els.saveTaskBtn.textContent = state.draftTask ? "Save item" : "Save changes";
  els.cancelDraftBtn.style.display = state.draftTask ? "block" : "none";
  populateDetailFields(task);
}

function addTask() {
  state.draftTask = blankTask();
  state.selectedTaskId = null;
  clearDetailFields();
  render();
  renderDetails();
  fields.title.focus();
}

function clearDetailFields() {
  fields.title.value = "";
  fields.details.value = "";
  fields.status.value = "Pending";
  fields.priority.value = "Medium";
  fields.deadline.value = "";
  fields.owner.value = "";
  fields.folder.value = defaultFolder();
  fields.tags.value = "";
  fields.notes.value = "";
  els.detailTitle.textContent = "Draft work item";
}

function selectTaskForEdit(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  state.draftTask = null;
  state.selectedTaskId = id;
  populateDetailFields(task);
  render();
  populateDetailFields(task);
  fields.title.focus();
}

function populateDetailFields(task) {
  if (!task) {
    els.detailTitle.textContent = "No item selected";
    fields.title.value = "";
    fields.details.value = "";
    fields.status.value = "Pending";
    fields.priority.value = "Medium";
    fields.deadline.value = "";
    fields.owner.value = "";
    fields.folder.value = state.folders.find((folder) => folder !== "All") || "";
    fields.tags.value = "";
    fields.notes.value = "";
    return;
  }

  els.detailTitle.textContent = task.title || "Draft work item";
  fields.title.value = task.title || "";
  fields.details.value = task.details || "";
  fields.status.value = task.status || "Pending";
  fields.priority.value = task.priority || "Medium";
  fields.deadline.value = task.deadline || "";
  fields.owner.value = task.owner || "";
  fields.folder.value = task.folder || defaultFolder();
  fields.tags.value = (task.tags || []).join(", ");
  fields.notes.value = task.notes || "";
}

function handleBoardAction(event) {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  event.preventDefault();
  event.stopPropagation();
  const id = actionButton.dataset.id;
  if (actionButton.dataset.action === "edit") selectTaskForEdit(id);
  if (actionButton.dataset.action === "delete") deleteTask(id);
}

function stopBoardActionPointer(event) {
  if (event.target.closest("[data-action]")) event.stopPropagation();
}

function handleBoardPointerUp(event) {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  event.preventDefault();
  event.stopPropagation();
  const id = actionButton.dataset.id;
  if (actionButton.dataset.action === "edit") selectTaskForEdit(id);
  if (actionButton.dataset.action === "delete") deleteTask(id);
}

function readFieldsIntoTask(task) {
  task.title = fields.title.value.trim();
  task.details = fields.details.value.trim();
  task.status = fields.status.value;
  task.priority = fields.priority.value;
  task.deadline = fields.deadline.value;
  task.owner = fields.owner.value.trim();
  task.folder = fields.folder.value || defaultFolder();
  task.tags = fields.tags.value.split(",").map((tag) => tag.trim()).filter(Boolean);
  task.notes = fields.notes.value.trim();
  task.updatedAt = new Date().toISOString();
}

function commitDraft() {
  if (!state.draftTask) return null;
  const task = state.draftTask;
  task.title = task.title || "Untitled work item";
  state.tasks.push(task);
  state.selectedTaskId = task.id;
  state.draftTask = null;
  return task;
}

function updateSelectedTask(event) {
  let task = state.draftTask || state.tasks.find((item) => item.id === state.selectedTaskId);
  if (!task) return;
  readFieldsIntoTask(task);
  if (state.draftTask && draftHasChanges(task)) {
    task = commitDraft();
    els.saveTaskBtn.textContent = "Save changes";
    els.cancelDraftBtn.disabled = true;
    els.cancelDraftBtn.style.display = "none";
  }
  els.detailTitle.textContent = task.title || "Draft work item";
  if (!state.draftTask) save();
  renderFolders();
  renderBoard();
  renderMetrics();
}

function saveCurrentTask() {
  let task = state.draftTask || state.tasks.find((item) => item.id === state.selectedTaskId);
  if (!task) return;
  readFieldsIntoTask(task);
  if (state.draftTask) task = commitDraft();
  save();
  render();
  selectTaskForEdit(task.id);
}

function cancelDraft() {
  if (!state.draftTask) return;
  state.draftTask = null;
  render();
}

function deleteSelectedTask() {
  if (state.draftTask) {
    state.draftTask = null;
    render();
    return;
  }
  if (!state.selectedTaskId) return;
  deleteTask(state.selectedTaskId);
}

function deleteTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  if (!confirm(`Delete "${task.title || "Untitled work item"}"?`)) return;
  state.tasks = state.tasks.filter((item) => item.id !== id);
  state.selectedTaskId = state.tasks[0]?.id || null;
  save();
  render();
}

function addFolder() {
  const name = prompt("Folder name");
  const cleaned = name?.trim();
  if (!cleaned || state.folders.includes(cleaned)) return;
  state.folders.push(cleaned);
  state.activeFolder = cleaned;
  save();
  render();
}

function deleteFolder(folder) {
  if (folder === "All") return;
  const taskCount = state.tasks.filter((task) => task.folder === folder).length;
  const fallback = state.folders.find((item) => item !== "All" && item !== folder) || "General";
  const message = taskCount
    ? `Delete "${folder}" and move ${taskCount} work item(s) to "${fallback}"?`
    : `Delete "${folder}"?`;
  if (!confirm(message)) return;
  if (!state.folders.includes(fallback)) state.folders.push(fallback);
  state.tasks.forEach((task) => {
    if (task.folder === folder) {
      task.folder = fallback;
      task.updatedAt = new Date().toISOString();
    }
  });
  if (state.draftTask?.folder === folder) state.draftTask.folder = fallback;
  state.folders = state.folders.filter((item) => item !== folder);
  if (state.activeFolder === folder) state.activeFolder = "All";
  if (state.folders.length === 1) state.folders.push("General");
  save();
  render();
}

function draftHasChanges(task) {
  return Boolean(
    task.title ||
    task.details ||
    task.deadline ||
    task.owner ||
    task.notes ||
    task.tags.length ||
    task.status !== "Pending" ||
    task.priority !== "Medium" ||
    task.folder !== defaultFolder()
  );
}

function exportJson() {
  const payload = JSON.stringify(dataPayload(), null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `workledger-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      state.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      state.folders = normalizeFolders(parsed.folders);
      state.selectedTaskId = state.tasks[0]?.id || null;
      save();
      render();
    } catch {
      alert("That JSON file could not be imported.");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function loadSample() {
  if (state.tasks.length && !confirm("Replace current tasks with sample data? Export first if you want a backup.")) return;
  state.tasks = sampleTasks();
  state.folders = normalizeFolders(["Operations", "Projects", "Personal"]);
  state.activeFolder = "All";
  state.selectedTaskId = state.tasks[0]?.id || null;
  save();
  render();
}

function openReport() {
  renderReport();
  els.reportDialog.showModal();
}

function reportTasks() {
  const scope = els.reportScope.value;
  if (scope === "all") return [...state.tasks];
  if (scope === "overdue" || scope === "soon") return state.tasks.filter((task) => deadlineState(task) === scope);
  return state.tasks.filter((task) => task.status === scope);
}

function renderReport() {
  const tasks = reportTasks().sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  const counts = {
    Pending: tasks.filter((task) => task.status === "Pending").length,
    "In Progress": tasks.filter((task) => task.status === "In Progress").length,
    Complete: tasks.filter((task) => task.status === "Complete").length,
    Blocked: tasks.filter((task) => task.status === "Blocked").length
  };
  els.reportOutput.innerHTML = `
    <h1>WorkLedger Report</h1>
    <p>Generated ${new Date().toLocaleString()}</p>
    <div class="report-summary">
      ${Object.entries(counts).map(([label, value]) => `
        <div class="metric-card">
          <span>${label}</span>
          <strong>${value}</strong>
        </div>
      `).join("")}
    </div>
    ${tasks.length ? tasks.map((task) => `
      <article class="report-item">
        <h2>${escapeHtml(task.title)}</h2>
        <p><strong>Status:</strong> ${escapeHtml(task.status)} | <strong>Priority:</strong> ${escapeHtml(task.priority)} | <strong>Folder:</strong> ${escapeHtml(task.folder || "Unfiled")}</p>
        <p><strong>Deadline:</strong> ${task.deadline ? formatDate(task.deadline) : "Not set"} | <strong>Owner:</strong> ${escapeHtml(task.owner || "Unassigned")}</p>
        <p>${escapeHtml(task.details || "No details.")}</p>
        ${task.notes ? `<p><strong>Notes:</strong> ${escapeHtml(task.notes)}</p>` : ""}
        ${(task.tags || []).length ? `<p><strong>Tags:</strong> ${task.tags.map(escapeHtml).join(", ")}</p>` : ""}
      </article>
    `).join("") : `<div class="empty-state">No tasks match this report.</div>`}
  `;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[char]);
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function bindEvents() {
  els.taskForm.addEventListener("submit", (event) => event.preventDefault());
  els.addTaskBtn.addEventListener("click", addTask);
  els.addFolderBtn.addEventListener("click", addFolder);
  els.exportJsonBtn.addEventListener("click", exportJson);
  els.connectFileBtn.addEventListener("click", connectAutosaveFile);
  els.importJsonInput.addEventListener("change", importJson);
  els.sampleBtn.addEventListener("click", loadSample);
  els.reportBtn.addEventListener("click", openReport);
  els.closeReportBtn.addEventListener("click", () => els.reportDialog.close());
  els.printReportBtn.addEventListener("click", () => window.print());
  els.reportScope.addEventListener("change", renderReport);
  els.saveTaskBtn.addEventListener("click", saveCurrentTask);
  els.cancelDraftBtn.addEventListener("click", cancelDraft);
  els.deleteTaskBtn.addEventListener("click", deleteSelectedTask);
  els.board.addEventListener("pointerdown", stopBoardActionPointer, true);
  els.board.addEventListener("pointerup", handleBoardPointerUp, true);
  els.board.addEventListener("mousedown", stopBoardActionPointer, true);
  els.board.addEventListener("click", handleBoardAction, true);
  els.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value;
    renderBoard();
  });
  els.statusFilter.addEventListener("change", (event) => {
    state.filters.status = event.target.value;
    renderBoard();
  });
  els.priorityFilter.addEventListener("change", (event) => {
    state.filters.priority = event.target.value;
    renderBoard();
  });
  Object.values(fields).forEach((field) => {
    field.addEventListener("input", updateSelectedTask);
    field.addEventListener("change", updateSelectedTask);
  });
}

load();
bindEvents();
state.selectedTaskId = state.tasks[0]?.id || null;
render();
renderFileButton();
loadFileHandle();
