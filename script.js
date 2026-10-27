const textarea = document.getElementById("listt");
const submitButton = document.getElementById("lalaland");
const inputSection = document.getElementById("inputSection");
const dashboard = document.getElementById("dashboard");
const peopleContainer = document.getElementById("peopleContainer");
const searchInput = document.getElementById("search");
const copyFullButton = document.getElementById("copyFull");
const clearAllButton = document.getElementById("clearAll");
const saveSessionButton = document.getElementById("saveSession");
const loadSessionButton = document.getElementById("loadSession");
const deleteSessionButton = document.getElementById("deleteSession");
const savedSessions = document.getElementById("savedSessions");
const savedSessionsInput = document.getElementById("savedSessionsInput");
const resumeSessionInput = document.getElementById("resumeSessionInput");
const autosaveStatus = document.getElementById("autosaveStatus");
const totalCount = document.getElementById("totalCount");
const stats = document.getElementById("stats");
const toast = document.getElementById("toast");
const progressDock = document.getElementById("progressDock");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");

let people = [];
let activeSessionName = "";
let toastTimeout;

const rememberedCategories = ["DIAL", "METH"];
const categories = {
    METH: { color: "meth", label: "METH" },
    DIAL: { color: "dial", label: "DIAL" },
    VM: { color: "vm", label: "VM" },
    BN: { color: "bn", label: "BN" },
    NA: { color: "na", label: "NA" },
    CON: { color: "con", label: "CON" },
    CANC: { color: "canc", label: "CANC" }
};

let history = readStorage("peopleHistory", {});
let sessions = readStorage("peopleSessions", {});
const CURRENT_SESSION_KEY = "peopleCurrentSession";

function readStorage(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
    } catch {
        return fallback;
    }
}

function normalizeName(name) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function saveHistory() {
    localStorage.setItem("peopleHistory", JSON.stringify(history));
}

function getPreviousType(name) {
    return history[normalizeName(name)]?.type ?? null;
}

function rememberPerson(person) {
    if (!rememberedCategories.includes(person.type)) return;
    history[normalizeName(person.name)] = { name: person.name, type: person.type };
    saveHistory();
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove("show"), 2200);
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast("Copied to clipboard!");
    } catch (error) {
        console.error(error);
        showToast("Could not copy text. Check clipboard permissions.");
    }
}

function persistCurrentList() {
    const payload = {
        people: people.map(person => ({ ...person })),
        activeSessionName,
        updatedAt: new Date().toISOString()
    };
    localStorage.setItem(CURRENT_SESSION_KEY, JSON.stringify(payload));
    if (activeSessionName && sessions[activeSessionName]) {
        sessions[activeSessionName] = { people: people.map(person => ({ ...person })), updatedAt: payload.updatedAt };
        localStorage.setItem("peopleSessions", JSON.stringify(sessions));
        refreshSessionOptions(activeSessionName);
    }
    autosaveStatus.textContent = `Autosaved${activeSessionName ? ` · ${activeSessionName}` : " · Current list"}`;
}

function saveNamedSession(name, silent = false) {
    const cleanName = name.trim();
    if (!cleanName) return false;
    sessions[cleanName] = { people: people.map(person => ({ ...person })), updatedAt: new Date().toISOString() };
    localStorage.setItem("peopleSessions", JSON.stringify(sessions));
    activeSessionName = cleanName;
    refreshSessionOptions(cleanName);
    persistCurrentList();
    if (!silent) showToast(`Session “${cleanName}” saved.`);
    return true;
}

function refreshSessionOptions(selected = "") {
    const names = Object.keys(sessions).sort((a, b) => a.localeCompare(b));
    [savedSessions, savedSessionsInput].forEach(select => {
        const previous = selected || select.value;
        select.replaceChildren();
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = names.length ? "Choose a session…" : "No saved sessions";
        select.appendChild(placeholder);
        names.forEach(name => {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });
        select.value = names.includes(previous) ? previous : "";
    });
}

function loadNamedSession(name) {
    if (!name || !sessions[name]) {
        showToast("Choose a saved session first.");
        return;
    }
    activeSessionName = name;
    people = sessions[name].people.map(person => ({
        name: String(person.name ?? ""),
        type: person.type ?? null,
        auto: Boolean(person.auto)
    }));
    searchInput.value = "";
    inputSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    progressDock.classList.remove("hidden");
    refreshSessionOptions(name);
    persistCurrentList();
    render();
    showToast(`Loaded “${name}”.`);
}

function restoreCurrentList() {
    const current = readStorage(CURRENT_SESSION_KEY, null);
    if (!current || !Array.isArray(current.people) || !current.people.length) return;
    people = current.people.map(person => ({
        name: String(person.name ?? ""),
        type: person.type ?? null,
        auto: Boolean(person.auto)
    }));
    activeSessionName = current.activeSessionName || "";
    refreshSessionOptions(activeSessionName);
    inputSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    progressDock.classList.remove("hidden");
    render();
    autosaveStatus.textContent = "Restored your last list from this browser";
}

submitButton.addEventListener("click", () => {
    const text = textarea.value.trim();
    if (!text) {
        showToast("Please enter some names.");
        return;
    }
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    let autoFlagged = 0;
    people = lines.map(name => {
        const previousType = getPreviousType(name);
        if (previousType) autoFlagged++;
        return { name, type: previousType, auto: Boolean(previousType) };
    });
    activeSessionName = "";
    searchInput.value = "";
    inputSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    progressDock.classList.remove("hidden");
    persistCurrentList();
    render();
    if (autoFlagged) showToast(`${autoFlagged} previous DIAL/METH member(s) automatically flagged for review.`);
});

function render() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    peopleContainer.replaceChildren();
    people.filter(person => person.name.toLowerCase().includes(searchTerm)).forEach(createPersonRow);
    updateStats();
    updateProgress();
}

function createPersonRow(person) {
    const row = document.createElement("div");
    row.className = "person";
    if (person.type) row.classList.add(`${person.type.toLowerCase()}-row`);
    if (person.auto || !person.type) row.classList.add("needs-review");

    const name = document.createElement("span");
    name.className = "person-name";
    name.textContent = person.name;
    row.appendChild(name);

    if (person.auto) {
        const autoBadge = document.createElement("span");
        autoBadge.className = "auto-badge";
        autoBadge.textContent = "AUTO · REVIEW";
        autoBadge.title = "Automatically assigned from history; click a category to confirm or change it.";
        row.appendChild(autoBadge);
    } else if (!person.type) {
        const pendingBadge = document.createElement("span");
        pendingBadge.className = "pending-badge";
        pendingBadge.textContent = "UNASSIGNED";
        row.appendChild(pendingBadge);
    }

    Object.keys(categories).forEach(type => {
        const button = document.createElement("button");
        button.className = `category-button ${categories[type].color}`;
        button.textContent = categories[type].label;
        if (person.type === type) button.classList.add("active");
        button.setAttribute("aria-label", `Classify ${person.name} as ${type}`);
        button.addEventListener("click", () => {
            person.type = type;
            person.auto = false;
            rememberPerson(person);
            persistCurrentList();
            render();
        });
        row.appendChild(button);
    });

    const copyButton = document.createElement("button");
    copyButton.className = "copy-button";
    copyButton.textContent = "COPY";
    copyButton.addEventListener("click", () => copyText(person.name));
    row.appendChild(copyButton);

    const clearButton = document.createElement("button");
    clearButton.className = "clear-button";
    clearButton.textContent = "CLEAR";
    clearButton.addEventListener("click", () => {
        person.type = null;
        person.auto = false;
        persistCurrentList();
        render();
    });
    row.appendChild(clearButton);
    peopleContainer.appendChild(row);
}

function updateStats() {
    totalCount.textContent = people.length;
    stats.replaceChildren();
    Object.keys(categories).forEach(type => {
        const count = people.filter(person => person.type === type).length;
        const card = document.createElement("div");
        card.className = `stat stat-${type.toLowerCase()}`;
        const label = document.createElement("span");
        label.className = "stat-label";
        label.textContent = type;
        const number = document.createElement("strong");
        number.className = "stat-number";
        number.textContent = count;
        card.append(label, number);
        stats.appendChild(card);
    });
    const unassigned = people.filter(person => !person.type).length;
    const unassignedCard = document.createElement("div");
    unassignedCard.className = "stat";
    const label = document.createElement("span");
    label.className = "stat-label";
    label.textContent = "UNASSIGNED";
    const number = document.createElement("strong");
    number.className = "stat-number";
    number.textContent = unassigned;
    unassignedCard.append(label, number);
    stats.appendChild(unassignedCard);
}

function updateProgress() {
    const total = people.length;
    // Auto-assigned people remain pending until manually confirmed.
    const pending = people.filter(person => !person.type || person.auto).length;
    const reviewed = total - pending;
    const percent = total ? Math.round((reviewed / total) * 100) : 0;
    progressText.textContent = `${reviewed} of ${total} reviewed · ${pending} pending`;
    progressPercent.textContent = `${percent}%`;
    progressFill.style.width = `${percent}%`;
    progressFill.classList.toggle("complete", total > 0 && percent === 100);
}

searchInput.addEventListener("input", render);

copyFullButton.addEventListener("click", () => {
    if (!people.length) {
        showToast("No names available.");
        return;
    }
    copyText(people.map(person => `${person.name} ${person.type ?? ""}`.trim()).join("\n"));
});

saveSessionButton.addEventListener("click", () => {
    const suggested = activeSessionName || `Session ${new Date().toLocaleDateString()}`;
    const name = prompt("Name this session:", suggested);
    if (name === null) return;
    if (!name.trim()) {
        showToast("Please enter a session name.");
        return;
    }
    if (sessions[name.trim()] && !confirm(`A session named “${name.trim()}” already exists. Replace it?`)) return;
    saveNamedSession(name);
});

loadSessionButton.addEventListener("click", () => loadNamedSession(savedSessions.value));
resumeSessionInput.addEventListener("click", () => loadNamedSession(savedSessionsInput.value));

deleteSessionButton.addEventListener("click", () => {
    const name = savedSessions.value;
    if (!name || !sessions[name]) {
        showToast("Choose a saved session first.");
        return;
    }
    if (!confirm(`Delete the saved session “${name}”? This cannot be undone.`)) return;
    delete sessions[name];
    localStorage.setItem("peopleSessions", JSON.stringify(sessions));
    if (activeSessionName === name) activeSessionName = "";
    refreshSessionOptions();
    showToast(`Deleted “${name}”.`);
});

clearAllButton.addEventListener("click", () => {
    if (!confirm("Clear the entire current list? Saved sessions and DIAL/METH history will remain.")) return;
    people = [];
    activeSessionName = "";
    textarea.value = "";
    searchInput.value = "";
    localStorage.removeItem(CURRENT_SESSION_KEY);
    dashboard.classList.add("hidden");
    progressDock.classList.add("hidden");
    inputSection.classList.remove("hidden");
    updateStats();
    updateProgress();
});

refreshSessionOptions();
restoreCurrentList();
updateStats();
updateProgress();
