// log.js — the table's event log: a short, readable record of what just
// happened on the table, shown in the side panel. Each entry carries the
// game's clock so a rally reads like a story: bumper, ramp, BAY complete.

export function makeLog(maxEntries) {
  const entries = [];
  const max = maxEntries || 9;
  return {
    entries,
    // Add an entry. `points` is 0 for news with no score attached.
    add(message, points) {
      const now = new Date();
      const stamp =
        String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
      entries.unshift({ time: stamp, message, points: points || 0 });
      if (entries.length > max) entries.pop();
    },
    clear() {
      entries.length = 0;
    },
  };
}
