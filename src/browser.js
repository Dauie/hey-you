// Firefox exposes Promise-based extension APIs on browser. Chromium also supports chrome.
export const extension = globalThis.browser ?? globalThis.chrome;
