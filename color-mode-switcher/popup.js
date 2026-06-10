document.addEventListener('DOMContentLoaded', async () => {
  const hostName = document.getElementById('hostName');
  const siteModeButtons = Array.from(document.querySelectorAll('[data-site-mode]'));
  const contrastLevel = document.getElementById('contrastLevel');
  const resetSiteBtn = document.getElementById('resetSiteBtn');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const pageUrl = getPageUrl(tab);

  if (!pageUrl) {
    renderRestrictedPage();
    return;
  }

  const host = ColorModeSettings.normalizeHost(pageUrl.hostname);
  hostName.textContent = host;

  await render();

  for (const button of siteModeButtons) {
    button.addEventListener('click', async () => {
      await ColorModeSettings.setHostMode(host, button.dataset.siteMode);
      await refreshCurrentTab();
      await render();
    });
  }

  contrastLevel.addEventListener('change', async () => {
    await ColorModeSettings.setContrastLevel(contrastLevel.value);
    await refreshCurrentTab();
    await render();
  });

  resetSiteBtn.addEventListener('click', async () => {
    await ColorModeSettings.setHostMode(host, ColorModeSettings.MODES.DEFAULT);
    await ColorModeSettings.setHostDisabled(host, false);
    await refreshCurrentTab();
    await render();
  });

  async function render() {
    const settings = await ColorModeSettings.getSettings(host);

    for (const button of siteModeButtons) {
      button.classList.toggle('active', button.dataset.siteMode === settings.hostMode);
    }

    contrastLevel.value = settings.contrastLevel;
  }

  async function refreshCurrentTab() {
    await ensureContentScripts();
    await sendMessage({ action: 'refreshColorModeSettings' });
  }

  async function ensureContentScripts() {
    try {
      await sendMessage({ action: 'refreshColorModeSettings' });
    } catch (error) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['settings.js', 'theme-engine.js', 'content.js']
      });
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ['inject.css']
      });
    }
  }

  function sendMessage(message) {
    return chrome.tabs.sendMessage(tab.id, message);
  }

  function renderRestrictedPage() {
    hostName.textContent = 'Restricted page';
    document.body.classList.add('restricted');
    document.querySelectorAll('button, select, input').forEach((element) => {
      element.disabled = true;
    });
  }
});

function getPageUrl(tab) {
  try {
    const url = new URL(tab?.url || '');
    if (!['http:', 'https:'].includes(url.protocol)) {
      return null;
    }
    return url;
  } catch (error) {
    return null;
  }
}
