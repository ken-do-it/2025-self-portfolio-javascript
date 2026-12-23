export let storageFailed = false;
export function read(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
export function write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); storageFailed=false;return true; } catch { storageFailed = true;return false; } }

export function clearPersonalData(){
  try{
    for(const key of Object.keys(localStorage))if(key.startsWith('hiken:'))localStorage.removeItem(key);
    return true;
  }catch{storageFailed=true;return false;}
}
