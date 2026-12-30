// Device settings must never be mixed with a learner's synchronised progress.
const key = 'chess.device.preferences';
function readPreferences() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    /* The game is still usable with blocked browser storage. */
  }
  return {
    sound: saved?.sound !== false,
    coordinates: saved?.coordinates !== false,
    quiet: saved?.quiet === true,
  };
}

let preferences = readPreferences();
const listeners = new Set<() => void>();
export function subscribePreferences(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function getPreferences() {
  return preferences;
}
export function togglePreference(name: keyof typeof preferences) {
  preferences = { ...preferences, [name]: !preferences[name] };
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(key, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
