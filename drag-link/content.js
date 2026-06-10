const HOTKEY = {
  altKey: false,
  metaKey: true,
  shiftKey: true,
  code: "KeyL"
};

let dragStart = null;
let lastDragRect = null;
let lastOpenAt = 0;
let overlay = null;

document.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || event.defaultPrevented) {
    return;
  }

  dragStart = {
    x: event.clientX,
    y: event.clientY
  };
  lastDragRect = null;
}, true);

document.addEventListener("mousemove", (event) => {
  if (!dragStart || event.buttons !== 1) {
    return;
  }

  const rect = normalizeRect(dragStart.x, dragStart.y, event.clientX, event.clientY);
  if (rect.width < 6 && rect.height < 6) {
    return;
  }

  lastDragRect = rect;
  renderOverlay(rect);
}, true);

document.addEventListener("mouseup", () => {
  dragStart = null;
  hideOverlaySoon();
}, true);

document.addEventListener("keydown", (event) => {
  if (
    event.altKey === HOTKEY.altKey &&
    event.metaKey === HOTKEY.metaKey &&
    event.shiftKey === HOTKEY.shiftKey &&
    event.code === HOTKEY.code &&
    !event.ctrlKey &&
    !event.altKey
  ) {
    event.preventDefault();
    openLinksInLastDragRect();
  }
}, true);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "OPEN_LINKS_IN_DRAG_AREA") {
    openLinksInLastDragRect();
  }
});

function openLinksInLastDragRect() {
  const now = Date.now();
  if (now - lastOpenAt < 750) {
    return;
  }
  lastOpenAt = now;

  if (!lastDragRect) {
    flashOverlay("Drag over an area first");
    return;
  }

  const urls = collectLinksInRect(lastDragRect);
  if (urls.length === 0) {
    flashOverlay("No links found");
    return;
  }

  chrome.runtime.sendMessage({
    type: "OPEN_LINKS",
    urls
  });
}

function collectLinksInRect(selectionRect) {
  const seen = new Set();
  const urls = [];

  for (const anchor of document.querySelectorAll("a[href]")) {
    const href = anchor.href;
    if (!href || seen.has(href) || !isElementUsable(anchor)) {
      continue;
    }

    const clientRects = Array.from(anchor.getClientRects());
    if (clientRects.some((linkRect) => rectsIntersect(selectionRect, linkRect))) {
      seen.add(href);
      urls.push(href);
    }
  }

  return urls;
}

function isElementUsable(element) {
  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    style.pointerEvents !== "none" &&
    element.getClientRects().length > 0
  );
}

function normalizeRect(startX, startY, endX, endY) {
  const left = Math.min(startX, endX);
  const top = Math.min(startY, endY);
  const right = Math.max(startX, endX);
  const bottom = Math.max(startY, endY);

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top
  };
}

function rectsIntersect(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function renderOverlay(rect) {
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.style.position = "fixed";
    overlay.style.zIndex = "2147483647";
    overlay.style.pointerEvents = "none";
    overlay.style.border = "2px solid #2563eb";
    overlay.style.background = "rgba(37, 99, 235, 0.12)";
    overlay.style.boxSizing = "border-box";
    overlay.style.borderRadius = "3px";
    document.documentElement.append(overlay);
  }

  overlay.textContent = "";
  overlay.style.display = "block";
  overlay.style.left = `${rect.left}px`;
  overlay.style.top = `${rect.top}px`;
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
}

function hideOverlaySoon() {
  if (!overlay) {
    return;
  }

  window.setTimeout(() => {
    if (overlay) {
      overlay.style.display = "none";
    }
  }, 350);
}

function flashOverlay(text) {
  const rect = lastDragRect ?? {
    left: 16,
    top: 16,
    width: 190,
    height: 36
  };

  renderOverlay(rect);
  overlay.textContent = text;
  overlay.style.color = "#1d4ed8";
  overlay.style.font = "12px system-ui, sans-serif";
  overlay.style.display = "grid";
  overlay.style.placeItems = "center";
  overlay.style.background = "rgba(219, 234, 254, 0.96)";
  hideOverlaySoon();

  window.setTimeout(() => {
    if (!overlay) {
      return;
    }
    overlay.style.color = "";
    overlay.style.font = "";
    overlay.style.display = "none";
    overlay.style.placeItems = "";
    overlay.style.background = "rgba(37, 99, 235, 0.12)";
  }, 900);
}
