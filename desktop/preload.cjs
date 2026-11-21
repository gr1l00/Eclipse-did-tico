const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('prismaDesktop', {
  isDesktop: true,
  platform: process.platform,
});
