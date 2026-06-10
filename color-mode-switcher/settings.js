(function () {
  const MODES = Object.freeze({
    DEFAULT: 'default',
    SYSTEM: 'system',
    LIGHT: 'light',
    DARK: 'dark'
  });

  const CONTRAST_LEVELS = Object.freeze({
    NORMAL: 'normal',
    HIGH: 'high'
  });

  const STORAGE_KEYS = Object.freeze({
    HOST_MODES: 'colorModeSwitcher.hostModes',
    DISABLED_HOSTS: 'colorModeSwitcher.disabledHosts',
    GLOBAL_MODE: 'colorModeSwitcher.globalMode',
    CONTRAST_LEVEL: 'colorModeSwitcher.contrastLevel'
  });

  const VALID_MODES = new Set(Object.values(MODES));
  const VALID_CONTRAST_LEVELS = new Set(Object.values(CONTRAST_LEVELS));

  function getStorageArea() {
    if (!globalThis.chrome || !chrome.storage || !chrome.storage.local) {
      throw new Error('chrome.storage.local is not available');
    }
    return chrome.storage.local;
  }

  function normalizeHost(host) {
    return String(host || '').trim().toLowerCase();
  }

  function normalizeMode(mode, fallback = MODES.DEFAULT) {
    return VALID_MODES.has(mode) ? mode : fallback;
  }

  function normalizeContrastLevel(level) {
    return VALID_CONTRAST_LEVELS.has(level) ? level : CONTRAST_LEVELS.NORMAL;
  }

  async function getAll() {
    const storage = getStorageArea();
    return storage.get([
      STORAGE_KEYS.HOST_MODES,
      STORAGE_KEYS.DISABLED_HOSTS,
      STORAGE_KEYS.GLOBAL_MODE,
      STORAGE_KEYS.CONTRAST_LEVEL
    ]);
  }

  async function getSettings(host) {
    const normalizedHost = normalizeHost(host);
    const data = await getAll();
    const hostModes = data[STORAGE_KEYS.HOST_MODES] || {};
    const disabledHosts = data[STORAGE_KEYS.DISABLED_HOSTS] || {};
    const hostMode = normalizeMode(hostModes[normalizedHost], MODES.DEFAULT);
    const globalMode = normalizeMode(data[STORAGE_KEYS.GLOBAL_MODE], MODES.DEFAULT);
    const effectiveMode = hostMode === MODES.DEFAULT ? globalMode : hostMode;

    return {
      host: normalizedHost,
      hostMode,
      globalMode,
      effectiveMode: normalizeMode(effectiveMode, MODES.DEFAULT),
      disabled: Boolean(disabledHosts[normalizedHost]),
      contrastLevel: normalizeContrastLevel(data[STORAGE_KEYS.CONTRAST_LEVEL])
    };
  }

  async function setHostMode(host, mode) {
    const normalizedHost = normalizeHost(host);
    const normalizedMode = normalizeMode(mode);
    const storage = getStorageArea();
    const data = await storage.get(STORAGE_KEYS.HOST_MODES);
    const hostModes = data[STORAGE_KEYS.HOST_MODES] || {};

    if (normalizedMode === MODES.DEFAULT) {
      delete hostModes[normalizedHost];
    } else {
      hostModes[normalizedHost] = normalizedMode;
    }

    await storage.set({ [STORAGE_KEYS.HOST_MODES]: hostModes });
  }

  async function setGlobalMode(mode) {
    await getStorageArea().set({
      [STORAGE_KEYS.GLOBAL_MODE]: normalizeMode(mode, MODES.DEFAULT)
    });
  }

  async function setHostDisabled(host, disabled) {
    const normalizedHost = normalizeHost(host);
    const storage = getStorageArea();
    const data = await storage.get(STORAGE_KEYS.DISABLED_HOSTS);
    const disabledHosts = data[STORAGE_KEYS.DISABLED_HOSTS] || {};

    if (disabled) {
      disabledHosts[normalizedHost] = true;
    } else {
      delete disabledHosts[normalizedHost];
    }

    await storage.set({ [STORAGE_KEYS.DISABLED_HOSTS]: disabledHosts });
  }

  async function setContrastLevel(level) {
    await getStorageArea().set({
      [STORAGE_KEYS.CONTRAST_LEVEL]: normalizeContrastLevel(level)
    });
  }

  globalThis.ColorModeSettings = {
    MODES,
    CONTRAST_LEVELS,
    STORAGE_KEYS,
    normalizeHost,
    normalizeMode,
    normalizeContrastLevel,
    getSettings,
    setHostMode,
    setGlobalMode,
    setHostDisabled,
    setContrastLevel
  };
})();
