chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "open-links-in-drag-area") {
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  chrome.tabs.sendMessage(tab.id, { type: "OPEN_LINKS_IN_DRAG_AREA" });
});

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "OPEN_LINKS" || !Array.isArray(message.urls)) {
    return;
  }

  const openerTabId = sender.tab?.id;
  const urls = message.urls.filter((url) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  });

  urls.forEach((url, index) => {
    chrome.tabs.create({
      url,
      active: false,
      openerTabId,
      index: sender.tab?.index == null ? undefined : sender.tab.index + index + 1
    });
  });
});
