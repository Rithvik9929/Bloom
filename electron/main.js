// Bloom — Electron main process.
// Owns the window, persistent storage (electron-store) and iCal fetching.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const Store = require("electron-store");
const ical = require("node-ical");
const { sendToReminders } = require("./reminders");

// Keep the data folder Bloom has always used ("electron-app"), but show the
// app as "Bloom" everywhere (the Mac menu bar: About Bloom, Quit Bloom...).
app.setPath("userData", path.join(app.getPath("appData"), "electron-app"));
app.setName("Bloom");

const store = new Store();
const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const isMac = process.platform === "darwin";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const DATA_KEYS = ["tasks", "labels", "events", "calendars", "settings"];

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// The vanilla version stored tasks as { name, label, color } and labels as
// { name, color }, plus a single "calendarURL". Upgrade them once, in place.
function migrateLegacyData() {
  if (store.get("schemaVersion", 0) >= 2) return;

  const oldLabels = store.get("labels", [{ name: "Default", color: "#944957" }]);
  const labels = oldLabels.map((l) => ({ id: l.id || uid(), name: l.name, color: l.color }));

  const oldTasks = store.get("tasks", []);
  const now = Date.now();
  const tasks = oldTasks.map((t, i) => {
    if (t.id) return t;
    const label = labels.find((l) => l.name === t.label);
    return {
      id: uid(),
      title: t.name || "Untitled",
      notes: "",
      done: false,
      doneAt: null,
      createdAt: now + i,
      due: null,
      dueTime: null,
      priority: 0,
      labelId: label ? label.id : null,
      subtasks: [],
    };
  });

  const calendars = store.get("calendars", []);
  const legacyUrl = store.get("calendarURL");
  if (legacyUrl && !calendars.some((c) => c.url === legacyUrl)) {
    calendars.push({ id: uid(), name: "My calendar", url: legacyUrl, color: "#6A8DB5", enabled: true, type: "ical", autoName: true });
  }

  // Keep the pre-React data around in case anything ever needs recovering.
  store.set("legacyBackup", { tasks: oldTasks, labels: oldLabels, calendarURL: legacyUrl || null });
  store.set({ labels, tasks, calendars, schemaVersion: 2 });
  store.delete("calendarURL");
}

ipcMain.handle("data:load", () => {
  const out = {};
  for (const key of DATA_KEYS) out[key] = store.get(key, null);
  return out;
});

ipcMain.handle("data:set", (_e, key, value) => {
  if (!DATA_KEYS.includes(key)) throw new Error(`Unknown data key: ${key}`);
  store.set(key, value);
  return true;
});

/* ------------------------------------------------------------------ */
/* Calendar subscriptions (iCal / webcal)                              */
/* ------------------------------------------------------------------ */

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const text = (v) => (v && typeof v === "object" ? v.val ?? "" : v ?? "");

async function fetchSource(source, from, to) {
  const url = String(source.url || "").trim().replace(/^webcal:\/\//i, "https://");
  if (!/^https?:\/\//i.test(url)) throw new Error("Calendar links must start with https:// or webcal://");

  // A slow or dead link shouldn't leave the calendar "syncing..." forever.
  const data = await Promise.race([
    ical.async.fromURL(url),
    new Promise((_, reject) => setTimeout(() => reject(new Error("The calendar took too long to answer. Try refresh in a bit.")), 20_000)),
  ]);
  const events = [];
  let calName = null;

  for (const key of Object.keys(data)) {
    const item = data[key];
    if (item.type === "VCALENDAR" && item["WR-CALNAME"]) calName = text(item["WR-CALNAME"]);
    if (item.type !== "VEVENT" || !item.start) continue;

    let instances = [];
    try {
      instances = ical.expandRecurringEvent(item, { from, to, expandOngoing: true });
    } catch {
      continue;
    }

    for (const inst of instances) {
      const ev = inst.event || item;
      const base = {
        id: `${source.id}:${item.uid || key}:${inst.start.getTime()}`,
        calendarId: source.id,
        title: text(inst.summary) || "(No title)",
        location: text(ev.location),
        notes: text(ev.description),
        url: typeof ev.url === "string" ? ev.url : text(ev.url),
        recurring: !!inst.isRecurring,
        readOnly: true,
      };
      if (inst.isFullDay) {
        // All-day: send calendar days (end is exclusive), not instants.
        let end = inst.end && inst.end > inst.start ? inst.end : new Date(inst.start.getTime() + 864e5);
        events.push({ ...base, allDay: true, start: dayKey(inst.start), end: dayKey(end) });
      } else {
        const end = inst.end && inst.end > inst.start ? inst.end : new Date(inst.start.getTime() + 36e5);
        events.push({ ...base, allDay: false, start: inst.start.toISOString(), end: end.toISOString() });
      }
    }
  }
  return { events, calName };
}

ipcMain.handle("calendar:fetch", async (_e, sources, fromISO, toISO) => {
  const from = new Date(fromISO);
  const to = new Date(toISO);
  const results = {};
  await Promise.all(
    (sources || []).map(async (s) => {
      try {
        results[s.id] = { ok: true, ...(await fetchSource(s, from, to)) };
      } catch (err) {
        results[s.id] = { ok: false, error: err?.message || String(err) };
      }
    })
  );
  return results;
});

ipcMain.handle("reminders:send", (_e, items) => sendToReminders(Array.isArray(items) ? items : []));

ipcMain.handle("shell:open", (_e, url) => {
  if (typeof url === "string" && /^https?:\/\//i.test(url)) shell.openExternal(url);
});

/* ------------------------------------------------------------------ */
/* Window                                                              */
/* ------------------------------------------------------------------ */

function createWindow() {
  const win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 900,
    minHeight: 620,
    // Bloom draws its own window buttons (the white pink-outlined squares) on every platform.
    frame: false,
    show: false,
    backgroundColor: "#F5B4C6",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "public", "bloom-logo.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Fade in once React has painted, instead of flashing an empty frame.
  win.once("ready-to-show", () => win.show());

  const sendMax = () => win.webContents.send("win:maximized", win.isMaximized());
  win.on("maximize", sendMax);
  win.on("unmaximize", sendMax);

  // Never let the renderer open new Electron windows; links go to the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  if (DEV_URL) win.loadURL(DEV_URL);
  else win.loadFile(path.join(__dirname, "..", "out", "renderer", "index.html"));
}

ipcMain.on("win:minimize", (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on("win:close", (e) => BrowserWindow.fromWebContents(e.sender)?.close());
ipcMain.on("win:maximize-toggle", (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win) return;
  win.isMaximized() ? win.unmaximize() : win.maximize();
});

// One Bloom at a time: a second copy would overwrite the first one's saves.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on("second-instance", () => {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  if (!gotLock) return;
  migrateLegacyData();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) app.quit();
});
