const STORAGE_KEY = "siteDataResetSettings";
const CONFIRM_WINDOW_MS = 6000;

const DEFAULT_SETTINGS = {
  reloadTab: true,
  dataTypes: {
    cookies: true,
    cache: true,
    localStorage: true,
    indexedDB: true,
    cacheStorage: true,
    serviceWorkers: true,
    fileSystems: true,
    webSQL: true
  }
};

let activeTab = null;
let currentTarget = null;
let confirmTimer = null;
let isConfirming = false;
let isWorking = false;

const elements = {};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  collectElements();
  bindEvents();

  try {
    const settings = await loadSettings();
    applySettings(settings);

    activeTab = await getActiveTab();
    currentTarget = getTargetFromTab(activeTab);
    renderTarget(currentTarget);
  } catch (error) {
    renderUnsupported(error.message || "Unable to read the current tab.");
  }

  updateResetState();
}

function collectElements() {
  elements.host = document.getElementById("host");
  elements.origin = document.getElementById("origin");
  elements.status = document.getElementById("status");
  elements.resetBtn = document.getElementById("resetBtn");
  elements.reloadTab = document.getElementById("reloadTab");
  elements.selectAllBtn = document.getElementById("selectAllBtn");
  elements.storageOnlyBtn = document.getElementById("storageOnlyBtn");
  elements.dataTypeInputs = Array.from(document.querySelectorAll("[data-type]"));
}

function bindEvents() {
  elements.resetBtn.addEventListener("click", handleResetClick);
  elements.reloadTab.addEventListener("change", saveSettingsFromUi);
  elements.selectAllBtn.addEventListener("click", selectAllTypes);
  elements.storageOnlyBtn.addEventListener("click", selectStorageTypes);

  elements.dataTypeInputs.forEach((input) => {
    input.addEventListener("change", () => {
      clearConfirmation();
      saveSettingsFromUi();
      updateResetState();
    });
  });
}

async function handleResetClick() {
  if (isWorking || !canReset()) {
    return;
  }

  if (!isConfirming) {
    requestConfirmation();
    return;
  }

  clearConfirmation();
  await resetSiteData();
}

function requestConfirmation() {
  isConfirming = true;
  elements.resetBtn.textContent = "Confirm Reset";
  elements.resetBtn.classList.add("confirm");
  showStatus("Press Confirm Reset within 6 seconds.", "warning");

  confirmTimer = window.setTimeout(() => {
    clearConfirmation();
    showStatus("Reset was not confirmed.", "");
  }, CONFIRM_WINDOW_MS);
}

function clearConfirmation() {
  if (confirmTimer) {
    window.clearTimeout(confirmTimer);
    confirmTimer = null;
  }

  isConfirming = false;
  elements.resetBtn.textContent = "Reset Site";
  elements.resetBtn.classList.remove("confirm");
}

async function resetSiteData() {
  const selectedTypes = getSelectedDataTypes();

  if (!currentTarget?.supported || Object.keys(selectedTypes).length === 0) {
    updateResetState();
    return;
  }

  isWorking = true;
  updateResetState();
  showStatus(`Resetting ${currentTarget.host}...`, "");

  try {
    await removeBrowsingData({ origins: [currentTarget.origin] }, selectedTypes);

    if (elements.reloadTab.checked && activeTab?.id) {
      await reloadTab(activeTab.id);
      showStatus("Site data reset. Tab reloaded.", "success");
    } else {
      showStatus("Site data reset.", "success");
    }
  } catch (error) {
    showStatus(error.message || "Reset failed.", "error");
  } finally {
    isWorking = false;
    updateResetState();
  }
}

function getTargetFromTab(tab) {
  if (!tab?.url) {
    return {
      supported: false,
      reason: "No active tab URL is available."
    };
  }

  let url;
  try {
    url = new URL(tab.url);
  } catch {
    return {
      supported: false,
      reason: "This tab URL cannot be parsed."
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return {
      supported: false,
      reason: "Site data reset is available only on http and https pages."
    };
  }

  return {
    supported: true,
    host: url.host,
    origin: url.origin
  };
}

function renderTarget(target) {
  if (!target?.supported) {
    renderUnsupported(target?.reason || "This page is not supported.");
    return;
  }

  elements.host.textContent = target.host;
  elements.origin.textContent = target.origin;
  showStatus("Ready.", "");
}

function renderUnsupported(message) {
  currentTarget = { supported: false, reason: message };
  elements.host.textContent = "Unsupported Page";
  elements.origin.textContent = message;
  showStatus(message, "error");
}

function canReset() {
  return Boolean(
    currentTarget?.supported &&
    Object.keys(getSelectedDataTypes()).length > 0 &&
    !isWorking
  );
}

function updateResetState() {
  const hasTypes = Object.keys(getSelectedDataTypes()).length > 0;

  elements.resetBtn.disabled = !currentTarget?.supported || !hasTypes || isWorking;

  if (!hasTypes && currentTarget?.supported) {
    showStatus("Select at least one data type.", "warning");
  }
}

function getSelectedDataTypes() {
  return elements.dataTypeInputs.reduce((dataTypes, input) => {
    if (input.checked) {
      dataTypes[input.dataset.type] = true;
    }
    return dataTypes;
  }, {});
}

function getSettingsFromUi() {
  return {
    reloadTab: elements.reloadTab.checked,
    dataTypes: elements.dataTypeInputs.reduce((dataTypes, input) => {
      dataTypes[input.dataset.type] = input.checked;
      return dataTypes;
    }, {})
  };
}

function applySettings(settings) {
  elements.reloadTab.checked = settings.reloadTab;

  elements.dataTypeInputs.forEach((input) => {
    input.checked = Boolean(settings.dataTypes[input.dataset.type]);
  });
}

function selectAllTypes() {
  clearConfirmation();
  elements.dataTypeInputs.forEach((input) => {
    input.checked = true;
  });
  saveSettingsFromUi();
  updateResetState();
}

function selectStorageTypes() {
  const storageTypes = new Set([
    "localStorage",
    "indexedDB",
    "cacheStorage",
    "serviceWorkers",
    "fileSystems",
    "webSQL"
  ]);

  clearConfirmation();
  elements.dataTypeInputs.forEach((input) => {
    input.checked = storageTypes.has(input.dataset.type);
  });
  saveSettingsFromUi();
  updateResetState();
}

function showStatus(message, type) {
  elements.status.textContent = message;
  elements.status.className = type ? `status ${type}` : "status";
}

async function loadSettings() {
  const result = await storageGet(STORAGE_KEY);
  const savedSettings = result[STORAGE_KEY] || {};

  return {
    reloadTab: savedSettings.reloadTab ?? DEFAULT_SETTINGS.reloadTab,
    dataTypes: {
      ...DEFAULT_SETTINGS.dataTypes,
      ...(savedSettings.dataTypes || {})
    }
  };
}

function saveSettingsFromUi() {
  storageSet({
    [STORAGE_KEY]: getSettingsFromUi()
  }).catch((error) => {
    showStatus(error.message || "Unable to save settings.", "error");
  });
}

function storageGet(keys) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve(result);
    });
  });
}

function storageSet(value) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(value, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}

function getActiveTab() {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      if (!tabs?.[0]) {
        reject(new Error("No active tab found."));
        return;
      }

      resolve(tabs[0]);
    });
  });
}

function removeBrowsingData(options, dataTypes) {
  return new Promise((resolve, reject) => {
    chrome.browsingData.remove(options, dataTypes, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}

function reloadTab(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.reload(tabId, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}
