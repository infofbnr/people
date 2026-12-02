
"use strict";

const textarea = document.getElementById("listt");
const submitButton = document.getElementById("lalaland");
const inputSection = document.getElementById("inputSection");
const dashboard = document.getElementById("dashboard");
const peopleContainer = document.getElementById("peopleContainer");
const searchInput = document.getElementById("search");
const categoryFilter = document.getElementById("categoryFilter");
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
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");
const progressDock = document.getElementById("progressDock");

let people = [];
let activeSessionName = "";
let toastTimeout;

const rememberedCategories = new Set(["DIAL", "METH"]);

const categoryTypes = [
    "METH", "DIAL", "VM", "BN", "NA", "CON", "CANC", "SPANISH"
];

const categories = {
    METH: { color: "meth", label: "METH" },
    DIAL: { color: "dial", label: "DIAL" },
    VM: { color: "vm", label: "VM" },
    BN: { color: "bn", label: "BN" },
    NA: { color: "na", label: "NA" },
    CON: { color: "con", label: "CON" },
    CANC: { color: "canc", label: "CANC" },
    SPANISH: { color: "spanish", label: "SPANISH" }
};

const CURRENT_SESSION_KEY = "peopleCurrentSession";

let history = readStorage("peopleHistory", {});
let sessions = readStorage("peopleSessions", {});

function readStorage(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`Could not save ${key}:`, error);
        showToast("Storage is full. Delete old saved sessions to free space.");
        return false;
    }
}

function normalizeName(name) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function saveHistory() {
    writeStorage("peopleHistory", history);
}

function getPreviousType(name) {
    return history[normalizeName(name)]?.type ?? null;
}

function rememberPerson(person) {
    if (!rememberedCategories.has(person.type)) return;
    history[normalizeName(person.name)] = {
        name: person.name,
        type: person.type
    };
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
    const updatedAt = new Date().toISOString();

    writeStorage(CURRENT_SESSION_KEY, {
        people,
        activeSessionName,
        updatedAt
    });

    if (activeSessionName && sessions[activeSessionName]) {
        sessions[activeSessionName].people = people;
        sessions[activeSessionName].updatedAt = updatedAt;
        writeStorage("peopleSessions", sessions);
        refreshSessionOptions(activeSessionName);
    }

    autosaveStatus.textContent =
        `Autosaved${activeSessionName ? ` · ${activeSessionName}` : " · Current list"}`;
}

function saveNamedSession(name, silent = false) {
    const cleanName = name.trim();
    if (!cleanName) return false;

    sessions[cleanName] = {
        people,
        updatedAt: new Date().toISOString()
    };

    if (!writeStorage("peopleSessions", sessions)) return false;

    activeSessionName = cleanName;
    refreshSessionOptions(cleanName);
    persistCurrentList();

    if (!silent) showToast(`Session “${cleanName}” saved.`);
    return true;
}

function refreshSessionOptions(selected = "") {
    const names = Object.keys(sessions).sort((a, b) => a.localeCompare(b));

    for (const select of [savedSessions, savedSessionsInput]) {
        const previous = selected || select.value;
        const fragment = document.createDocumentFragment();

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = names.length
            ? "Choose a session…"
            : "No saved sessions";

        fragment.appendChild(placeholder);

        for (const name of names) {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            fragment.appendChild(option);
        }

        select.replaceChildren(fragment);
        select.value = names.includes(previous) ? previous : "";
    }
}

function showDashboard() {
    inputSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    progressDock.classList.remove("hidden");
}

function resetFilters() {
    searchInput.value = "";
    categoryFilter.value = "ALL";
}

function loadNamedSession(name) {
    const session = sessions[name];

    if (!name || !session || !Array.isArray(session.people)) {
        showToast("Choose a saved session first.");
        return;
    }

    activeSessionName = name;

    people = session.people.map(person => ({
        name: String(person.name ?? ""),
        type: person.type ?? null,
        auto: Boolean(person.auto)
    }));

    resetFilters();
    showDashboard();
    refreshSessionOptions(name);
    persistCurrentList();
    render();

    showToast(`Loaded “${name}”.`);
}

function restoreCurrentList() {
    const current = readStorage(CURRENT_SESSION_KEY, null);

    if (!current || !Array.isArray(current.people) || !current.people.length) {
        return;
    }

    people = current.people.map(person => ({
        name: String(person.name ?? ""),
        type: person.type ?? null,
        auto: Boolean(person.auto)
    }));

    activeSessionName = current.activeSessionName || "";

    refreshSessionOptions(activeSessionName);
    showDashboard();
    render();

    autosaveStatus.textContent = "Restored your last list from this browser";
}

function createPersonRow(person, index) {
    const row = document.createElement("div");
    row.className = "person";
    row.dataset.index = index;

    if (person.type) {
        row.classList.add(`${person.type.toLowerCase()}-row`);
    }

    if (person.auto || !person.type) {
        row.classList.add("needs-review");
    }

    const name = document.createElement("span");
    name.className = "person-name";
    name.textContent = person.name;
    row.appendChild(name);

    if (person.auto) {
        const badge = document.createElement("span");
        badge.className = "auto-badge";
        badge.textContent = "AUTO · REVIEW";
        badge.title =
            "Automatically assigned from history; click a category to confirm or change it.";
        row.appendChild(badge);
    } else if (!person.type) {
        const badge = document.createElement("span");
        badge.className = "pending-badge";
        badge.textContent = "UNASSIGNED";
        row.appendChild(badge);
    }

    for (const type of categoryTypes) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = `category-button ${categories[type].color}`;
        button.textContent = categories[type].label;
        button.dataset.action = "classify";
        button.dataset.type = type;

        if (person.type === type) {
            button.classList.add("active");
        }

        button.setAttribute(
            "aria-label",
            `Classify ${person.name} as ${type}`
        );

        row.appendChild(button);
    }

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-button";
    copyButton.textContent = "COPY";
    copyButton.dataset.action = "copy";
    row.appendChild(copyButton);

    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "clear-button";
    clearButton.textContent = "CLEAR";
    clearButton.dataset.action = "clear";
    row.appendChild(clearButton);

    return row;
}

function render() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedCategory = categoryFilter.value;
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < people.length; index++) {
        const person = people[index];

        const matchesSearch =
            !searchTerm || person.name.toLowerCase().includes(searchTerm);

        const matchesCategory =
            selectedCategory === "ALL" ||
            (selectedCategory === "UNASSIGNED"
                ? !person.type
                : person.type === selectedCategory);

        if (matchesSearch && matchesCategory) {
            fragment.appendChild(createPersonRow(person, index));
        }
    }

    peopleContainer.replaceChildren(fragment);
    updateStats();
    updateProgress();
}

peopleContainer.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button || !peopleContainer.contains(button)) return;

    const row = button.closest(".person");
    const person = row ? people[Number(row.dataset.index)] : null;

    if (!person) return;

    switch (button.dataset.action) {
        case "classify":
            person.type = button.dataset.type;
            person.auto = false;
            rememberPerson(person);
            persistCurrentList();
            render();
            break;

        case "copy":
            copyText(person.name);
            break;

        case "clear":
            person.type = null;
            person.auto = false;
            persistCurrentList();
            render();
            break;
    }
});

function updateStats() {
    totalCount.textContent = people.length;

    const counts = Object.create(null);

    for (const type of categoryTypes) {
        counts[type] = 0;
    }

    let unassigned = 0;

    for (const person of people) {
        if (person.type && counts[person.type] !== undefined) {
            counts[person.type]++;
        }

        if (!person.type) {
            unassigned++;
        }
    }

    const fragment = document.createDocumentFragment();

    for (const type of categoryTypes) {
        const card = document.createElement("div");
        card.className = `stat stat-${type.toLowerCase()}`;

        const label = document.createElement("span");
        label.className = "stat-label";
        label.textContent = type;

        const number = document.createElement("strong");
        number.className = "stat-number";
        number.textContent = counts[type];

        card.append(label, number);
        fragment.appendChild(card);
    }

    const card = document.createElement("div");
    card.className = "stat";

    const label = document.createElement("span");
    label.className = "stat-label";
    label.textContent = "UNASSIGNED";

    const number = document.createElement("strong");
    number.className = "stat-number";
    number.textContent = unassigned;

    card.append(label, number);
    fragment.appendChild(card);

    stats.replaceChildren(fragment);
}

function updateProgress() {
    const total = people.length;
    let pending = 0;

    for (const person of people) {
        if (!person.type || person.auto) pending++;
    }

    const reviewed = total - pending;
    const percent = total ? Math.round((reviewed / total) * 100) : 0;

    progressText.textContent =
        `${reviewed} of ${total} reviewed · ${pending} pending`;

    progressPercent.textContent = `${percent}%`;
    progressFill.style.width = `${percent}%`;
    progressFill.classList.toggle(
        "complete",
        total > 0 && percent === 100
    );
}

submitButton.addEventListener("click", () => {
    const text = textarea.value.trim();

    if (!text) {
        showToast("Please enter some names.");
        return;
    }

    const lines = text
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    let autoFlagged = 0;

    people = lines.map(name => {
        const previousType = getPreviousType(name);

        if (previousType) autoFlagged++;

        return {
            name,
            type: previousType,
            auto: Boolean(previousType)
        };
    });

    activeSessionName = "";
    resetFilters();
    showDashboard();
    persistCurrentList();
    render();

    if (autoFlagged) {
        showToast(
            `${autoFlagged} previous DIAL/METH member(s) automatically flagged for review.`
        );
    }
});

searchInput.addEventListener("input", render);
categoryFilter.addEventListener("change", render);

copyFullButton.addEventListener("click", () => {
    if (!people.length) {
        showToast("No names available.");
        return;
    }

    copyText(
        people.map(person =>
            `${person.name} ${person.type ?? ""}`.trim()
        ).join("\n")
    );
});

saveSessionButton.addEventListener("click", () => {
    const suggested =
        activeSessionName || `Session ${new Date().toLocaleDateString()}`;

    const name = prompt("Name this session:", suggested);

    if (name === null) return;

    if (!name.trim()) {
        showToast("Please enter a session name.");
        return;
    }

    const cleanName = name.trim();

    if (
        sessions[cleanName] &&
        !confirm(`A session named “${cleanName}” already exists. Replace it?`)
    ) {
        return;
    }

    saveNamedSession(cleanName);
});

loadSessionButton.addEventListener("click", () => {
    loadNamedSession(savedSessions.value);
});

resumeSessionInput.addEventListener("click", () => {
    loadNamedSession(savedSessionsInput.value);
});

deleteSessionButton.addEventListener("click", () => {
    const name = savedSessions.value;

    if (!name || !sessions[name]) {
        showToast("Choose a saved session first.");
        return;
    }

    if (!confirm(`Delete the saved session “${name}”? This cannot be undone.`)) {
        return;
    }

    delete sessions[name];
    writeStorage("peopleSessions", sessions);

    if (activeSessionName === name) {
        activeSessionName = "";
    }

    refreshSessionOptions();
    showToast(`Deleted “${name}”.`);
});

clearAllButton.addEventListener("click", () => {
    if (!confirm(
        "Clear the entire current list? Saved sessions and DIAL/METH history will remain."
    )) {
        return;
    }

    people = [];
    activeSessionName = "";
    textarea.value = "";
    resetFilters();

    localStorage.removeItem(CURRENT_SESSION_KEY);

    dashboard.classList.add("hidden");
    progressDock.classList.add("hidden");
    inputSection.classList.remove("hidden");

    peopleContainer.replaceChildren();
    updateStats();
    updateProgress();
});

refreshSessionOptions();
restoreCurrentList();
updateStats();
updateProgress();
