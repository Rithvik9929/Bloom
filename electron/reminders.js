// Sends Bloom tasks to Apple Reminders using JavaScript for Automation (macOS only).
// The first run asks the user to allow Bloom to control Reminders.
const { execFile } = require("child_process");

// Runs inside osascript. Receives the tasks as JSON in argv[0], returns JSON.
const JXA = `
function run(argv) {
  var items = JSON.parse(argv[0]);
  var app = Application("Reminders");
  var lists = {};
  function listNamed(name) {
    if (lists[name]) return lists[name];
    var found = app.lists.whose({ name: name })();
    var list = found.length ? found[0] : null;
    if (!list) {
      list = app.List({ name: name });
      app.lists.push(list);
      list = app.lists.whose({ name: name })()[0];
    }
    lists[name] = list;
    return list;
  }
  function existing(id) {
    if (!id) return null;
    try {
      var m = app.reminders.whose({ id: id })();
      return m.length ? m[0] : null;
    } catch (e) { return null; }
  }
  var out = [];
  for (var i = 0; i < items.length; i++) {
    var t = items[i];
    try {
      var r = existing(t.appleId);
      if (!r) {
        if (t.done) { out.push({ id: t.id, appleId: null, skipped: true }); continue; }
        var list = listNamed(t.list);
        var made = app.Reminder({ name: t.title, body: t.notes, priority: t.priority });
        list.reminders.push(made);
        try {
          made.id();
          r = made;
        } catch (e) {
          var all = list.reminders.whose({ name: t.title, completed: false })();
          r = all[all.length - 1];
        }
      } else {
        // Ticked off in Reminders but still open in Bloom: bring that back instead of undoing it.
        if (!t.done && r.completed()) {
          out.push({ id: t.id, appleId: r.id(), doneInReminders: true });
          continue;
        }
        r.name = t.title;
        r.body = t.notes;
        r.priority = t.priority;
      }
      if (t.due) {
        if (t.allDay) r.alldayDueDate = new Date(t.due);
        else r.dueDate = new Date(t.due);
      } else {
        try { r.dueDate = null; } catch (e) {}
      }
      r.completed = !!t.done;
      out.push({ id: t.id, appleId: r.id() });
    } catch (e) {
      out.push({ id: t.id, error: String(e) });
    }
  }
  return JSON.stringify(out);
}
`;

function sendToReminders(items) {
  if (process.platform !== "darwin") {
    return Promise.resolve({ ok: false, error: "Apple Reminders is only available on a Mac." });
  }
  return new Promise((resolve) => {
    execFile(
      "osascript",
      ["-l", "JavaScript", "-e", JXA, JSON.stringify(items)],
      { timeout: 120_000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          const msg = String(stderr || err.message);
          const denied = /-1743|not allowed|Not authorized/i.test(msg);
          resolve({
            ok: false,
            error: denied
              ? "Bloom isn't allowed to use Reminders yet. Turn it on in System Settings → Privacy & Security → Automation."
              : msg.trim(),
          });
          return;
        }
        try {
          resolve({ ok: true, results: JSON.parse(stdout.trim()) });
        } catch {
          resolve({ ok: false, error: "Reminders sent back something unexpected." });
        }
      }
    );
  });
}

module.exports = { sendToReminders };
