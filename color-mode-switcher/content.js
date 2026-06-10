(function () {
  async function readAndApplySettings() {
    const settings = await ColorModeSettings.getSettings(window.location.hostname);
    ColorModeThemeEngine.apply(settings);
    return settings;
  }

  function sendResponseSafely(sendResponse, payload) {
    try {
      sendResponse(payload);
    } catch (error) {
      // The sender may have gone away after async work.
    }
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (!request || !request.action) {
      return false;
    }

    if (request.action === 'refreshColorModeSettings') {
      readAndApplySettings()
        .then((settings) => sendResponseSafely(sendResponse, { success: true, settings }))
        .catch((error) => sendResponseSafely(sendResponse, { success: false, error: error.message }));
      return true;
    }

    if (request.action === 'reanalyzeColorMode') {
      ColorModeThemeEngine.reanalyze();
      sendResponse({ success: true });
      return false;
    }

    return false;
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') {
      return;
    }

    const watchedKeys = Object.values(ColorModeSettings.STORAGE_KEYS);
    if (watchedKeys.some((key) => Object.prototype.hasOwnProperty.call(changes, key))) {
      readAndApplySettings().catch(() => {});
    }
  });

  readAndApplySettings().catch(() => {});

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      readAndApplySettings().catch(() => {});
    }, { once: true });
  }
})();
