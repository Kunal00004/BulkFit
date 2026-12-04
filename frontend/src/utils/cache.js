const PREFIX = "bulkfit_cache_";

export function getCache(key) {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCache(key, data) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCache() {
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
    });
  } catch {
    // Ignore errors
  }
}