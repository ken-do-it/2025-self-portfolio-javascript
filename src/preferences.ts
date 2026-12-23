export let storageFailed = false;
export function read(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
export function write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { storageFailed = true; } }
