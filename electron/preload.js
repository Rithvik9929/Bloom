const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bloom", {
  platform: process.platform,
  window: {
    minimize: () => ipcRenderer.send("win:minimize"),
    toggleMaximize: () => ipcRenderer.send("win:maximize-toggle"),
    close: () => ipcRenderer.send("win:close"),
    onMaximized: (cb) => {
      const listener = (_e, value) => cb(value);
      ipcRenderer.on("win:maximized", listener);
      return () => ipcRenderer.removeListener("win:maximized", listener);
    },
  },
  data: {
    load: () => ipcRenderer.invoke("data:load"),
    set: (key, value) => ipcRenderer.invoke("data:set", key, value),
  },
  calendar: {
    fetch: (sources, fromISO, toISO) => ipcRenderer.invoke("calendar:fetch", sources, fromISO, toISO),
  },
  reminders: {
    send: (items) => ipcRenderer.invoke("reminders:send", items),
  },
  openExternal: (url) => ipcRenderer.invoke("shell:open", url),
});
