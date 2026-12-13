/**
 * PixelVault Electron Preload Script
 * Strictly isolated contextBridge exposing only explicit vault IPC methods.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pixelVaultDesktop', {
  isElectron: true,
  getStatus: () => ipcRenderer.invoke('pv:status'),
  getVault: () => ipcRenderer.invoke('pv:getVault'),
  saveVault: (nextData) => ipcRenderer.invoke('pv:saveVault', nextData),
  unlock: (passcode) => ipcRenderer.invoke('pv:unlock', passcode),
  lock: () => ipcRenderer.invoke('pv:lock'),
  setPasscode: (newPasscode, currentPasscode = null) =>
    ipcRenderer.invoke('pv:setPasscode', { newPasscode, currentPasscode }),
  disablePasscode: (currentPasscode) => ipcRenderer.invoke('pv:disablePasscode', currentPasscode),
  exportBundle: (opts) => ipcRenderer.invoke('pv:exportBundle', opts),
  importBundle: (content, mode, passcode) =>
    ipcRenderer.invoke('pv:importBundle', { content, mode, passcode }),
  loadSample: () => ipcRenderer.invoke('pv:loadSample'),
  clearVault: () => ipcRenderer.invoke('pv:clearVault'),
  listBackups: () => ipcRenderer.invoke('pv:listBackups'),
  openDataDir: () => ipcRenderer.invoke('pv:openDataDir'),
  clearClipboard: (expectedText) => ipcRenderer.invoke('pv:clearClipboard', expectedText)
});
