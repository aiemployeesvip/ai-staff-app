// The only bridge between the app's page and the desktop: window.desktop.
// Site tabs never get this (they have no preload at all).
const { contextBridge, ipcRenderer } = require('electron');

const rect = (r) => ({ x: r.x, y: r.y, width: r.width, height: r.height });

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  listSites: () => ipcRenderer.invoke('sites:list'),
  showSite: (id, r) => ipcRenderer.invoke('sites:show', id, rect(r)),
  setBounds: (r) => ipcRenderer.invoke('sites:bounds', rect(r)),
  hideSites: () => ipcRenderer.invoke('sites:hide'),
  siteStatus: (id) => ipcRenderer.invoke('sites:status', id),
  navigate: (id, action) => ipcRenderer.invoke('sites:nav', id, action),
  signOut: (id) => ipcRenderer.invoke('sites:signout', id),
  setSiteUrl: (id, url) => ipcRenderer.invoke('sites:setUrl', id, url),
  searchSite: (id, query) => ipcRenderer.invoke('sites:search', id, query),   // deep-link a tab to a search (Flights/Maps)
  addCustomSite: (id, name, url) => ipcRenderer.invoke('sites:addCustom', id, name, url),
  look: (id) => ipcRenderer.invoke('sites:look', id),
  // Human-paced automation in a logged-in tab; stops and reports a login/CAPTCHA instead of faking it.
  run: (id, steps) => ipcRenderer.invoke('sites:run', id, steps),
  challenge: (id) => ipcRenderer.invoke('sites:challenge', id),
  onRunStep: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('sites:run:step', f); return () => ipcRenderer.removeListener('sites:run:step', f); },
  // Keeping sign-ins: back up / restore the saved sessions, and refresh them so they don't go idle.
  backupSessions: (destDir) => ipcRenderer.invoke('sites:backup', destDir),
  restoreSessions: (srcDir) => ipcRenderer.invoke('sites:restore', srcDir),
  refreshSessions: (ids) => ipcRenderer.invoke('sites:refresh', ids),
  getKeepAlive: () => ipcRenderer.invoke('sites:keepalive:get'),
  setKeepAlive: (enabled) => ipcRenderer.invoke('sites:keepalive:set', enabled),
  // Google: the supported sign-in (opens your normal browser) + official API calls.
  google: {
    connect: () => ipcRenderer.invoke('google:connect'),
    status: () => ipcRenderer.invoke('google:status'),
    disconnect: () => ipcRenderer.invoke('google:disconnect'),
    call: (service, method, args) => ipcRenderer.invoke('google:call', service, method, args),
  },
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  onSiteChanged: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('sites:changed', f); return () => ipcRenderer.removeListener('sites:changed', f); },
  onSiteStatus: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('sites:status', f); return () => ipcRenderer.removeListener('sites:status', f); },
  onNeedsLogin: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('sites:needslogin', f); return () => ipcRenderer.removeListener('sites:needslogin', f); },
  onKeepAlive: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('sites:keepalive', f); return () => ipcRenderer.removeListener('sites:keepalive', f); },
});
