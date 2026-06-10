// Bookmark search + folder path display (MV3 popup)
// - Search bookmarks
// - Show folder breadcrumb for each result
// - Open in current tab / new tab
// - Open All (all search results except current page)
// - Sort options
// - Edit/Delete/Move bookmarks
// - URL/Name converter

const $ = (id) => document.getElementById(id);

const state = {
  nodes: new Map(),     // id -> { id, parentId, title, url, isFolder }
  parent: new Map(),    // id -> parentId
  pathCache: new Map(), // nodeId -> breadcrumb
  ready: false,
  lastQuery: "",
  lastUrlResults: [],   // [{id, title, url, ...}] only URL bookmarks
  sortBy: "name",       // sorting option: "name", "modified", "folder"
  searchScope: "both"   // search option: "both", "title", "url"
};

function normalizeWhitespace(s) {
  return (s ?? "").replace(/\s+/g, " ").trim();
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildBulkPreview(title, candidates) {
  const sample = candidates
    .slice(0, 8)
    .map((item, index) => `${index + 1}. ${item.title || "(Untitled)"}`)
    .join("\n");
  const remaining = candidates.length > 8 ? `\n...and ${candidates.length - 8} more` : "";
  return `${title}\n\n${candidates.length} bookmark(s) will be changed.\n\n${sample}${remaining}\n\nProceed?`;
}

// 정렬 함수들
function sortResults(results) {
  const sorted = [...results];
  
  if (state.sortBy === "name") {
    sorted.sort((a, b) => {
      const aTitle = (a.title || "").toLowerCase();
      const bTitle = (b.title || "").toLowerCase();
      return aTitle.localeCompare(bTitle);
    });
  } else if (state.sortBy === "modified") {
    sorted.sort((a, b) => {
      const aDate = a.dateAdded || 0;
      const bDate = b.dateAdded || 0;
      return bDate - aDate; // 최신 순서
    });
  } else if (state.sortBy === "folder") {
    sorted.sort((a, b) => {
      const aBreadcrumb = getBreadcrumbForNodeId(a.id);
      const bBreadcrumb = getBreadcrumbForNodeId(b.id);
      if (aBreadcrumb !== bBreadcrumb) {
        return aBreadcrumb.localeCompare(bBreadcrumb);
      }
      return (a.title || "").localeCompare(b.title || "");
    });
  }
  
  return sorted;
}

// 북마크 편집 기능
async function editBookmark(bookmarkId) {
  const bookmark = state.nodes.get(bookmarkId);
  if (!bookmark || bookmark.isFolder) return;

  const newTitle = prompt("Edit bookmark title:", bookmark.title);
  if (newTitle === null) return;

  try {
    await chrome.bookmarks.update(bookmarkId, { title: newTitle.trim() });
    // 캐시 업데이트
    bookmark.title = newTitle.trim();
    // 현재 검색 다시 실행
    if (state.lastQuery) {
      doSearch(state.lastQuery);
    }
    $("mode").textContent = "Bookmark updated";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  } catch (error) {
    console.error("Failed to update bookmark:", error);
    $("mode").textContent = "Update failed";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  }
}

async function deleteBookmark(bookmarkId) {
  const bookmark = state.nodes.get(bookmarkId);
  if (!bookmark) return;

  const name = bookmark.title || (bookmark.isFolder ? "(Folder)" : "(Untitled)");
  const confirm = window.confirm(`Delete "${name}"?`);
  if (!confirm) return;

  try {
    await chrome.bookmarks.remove(bookmarkId);
    // 캐시에서 제거
    state.nodes.delete(bookmarkId);
    state.parent.delete(bookmarkId);
    state.pathCache.delete(bookmarkId);
    // 현재 검색 다시 실행
    if (state.lastQuery) {
      doSearch(state.lastQuery);
    }
    $("mode").textContent = "Bookmark deleted";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  } catch (error) {
    console.error("Failed to delete bookmark:", error);
    $("mode").textContent = "Delete failed";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  }
}

async function moveBookmark(bookmarkId) {
  // 간단한 폴더 선택 대화상자
  const folders = Array.from(state.nodes.values())
    .filter(node => node.isFolder)
    .map(node => ({ id: node.id, title: getBreadcrumbForNodeId(node.id) }))
    .sort((a, b) => a.title.localeCompare(b.title));

  if (folders.length === 0) {
    $("mode").textContent = "No folders available";
    setTimeout(() => ($("mode").textContent = ""), 1000);
    return;
  }

  let folderList = "Select destination folder:\n\n";
  folders.forEach((f, i) => {
    folderList += `${i + 1}. ${f.title}\n`;
  });

  const choice = prompt(folderList, "1");
  if (choice === null) return;

  const index = parseInt(choice) - 1;
  if (index < 0 || index >= folders.length) {
    $("mode").textContent = "Invalid selection";
    setTimeout(() => ($("mode").textContent = ""), 1000);
    return;
  }

  try {
    await chrome.bookmarks.move(bookmarkId, { parentId: folders[index].id });
    // 캐시 업데이트
    const bookmark = state.nodes.get(bookmarkId);
    if (bookmark) {
      bookmark.parentId = folders[index].id;
      state.parent.set(bookmarkId, folders[index].id);
      state.pathCache.delete(bookmarkId); // 경로 캐시 무효화
    }
    // 현재 검색 다시 실행
    if (state.lastQuery) {
      doSearch(state.lastQuery);
    }
    $("mode").textContent = "Bookmark moved";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  } catch (error) {
    console.error("Failed to move bookmark:", error);
    $("mode").textContent = "Move failed";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  }
}

// URL 일괄 변환 기능
async function convertUrls(findUrl, replaceUrl) {
  if (!findUrl.trim()) {
    $("convertStatus").textContent = "찾을 URL을 입력하세요";
    $("convertStatus").className = "convertStatus error";
    return;
  }

  $("convertStatus").textContent = "대상 확인 중...";
  $("convertStatus").className = "convertStatus";

  const pattern = new RegExp(escapeRegExp(findUrl), "g");
  const candidates = Array.from(state.nodes.values())
    .filter((bookmark) => bookmark.url && !bookmark.isFolder && bookmark.url.includes(findUrl))
    .map((bookmark) => ({
      ...bookmark,
      newUrl: bookmark.url.replace(pattern, replaceUrl)
    }))
    .filter((bookmark) => bookmark.newUrl !== bookmark.url);

  if (candidates.length === 0) {
    $("convertStatus").textContent = "일치하는 북마크가 없습니다";
    $("convertStatus").className = "convertStatus";
    return;
  }

  const confirmed = window.confirm(buildBulkPreview("URL bulk replace preview", candidates));
  if (!confirmed) {
    $("convertStatus").textContent = "변환 취소됨";
    $("convertStatus").className = "convertStatus";
    return;
  }

  $("convertStatus").textContent = "변환 중...";

  let count = 0;
  let errors = 0;

  try {
    for (const bookmark of candidates) {
      try {
        await chrome.bookmarks.update(bookmark.id, { url: bookmark.newUrl });
        const cached = state.nodes.get(bookmark.id);
        if (cached) cached.url = bookmark.newUrl;
        count++;
      } catch (error) {
        console.error(`Failed to update bookmark ${bookmark.id}:`, error);
        errors++;
      }
    }

    if (errors > 0) {
      $("convertStatus").textContent = `${count}개 변환됨, ${errors}개 실패`;
      $("convertStatus").className = "convertStatus error";
    } else {
      $("convertStatus").textContent = `✓ ${count}개 URL이 성공적으로 변환되었습니다`;
      $("convertStatus").className = "convertStatus success";
      
      // 현재 검색이 있으면 다시 실행
      if (state.lastQuery) {
        setTimeout(() => doSearch(state.lastQuery), 500);
      }
    }

    // 3초 후 메시지 지우기
    setTimeout(() => {
      $("convertStatus").textContent = "";
      $("convertStatus").className = "convertStatus";
    }, 3000);

  } catch (error) {
    console.error("URL conversion error:", error);
    $("convertStatus").textContent = "오류 발생: " + error.message;
    $("convertStatus").className = "convertStatus error";
  }
}

// 제목 일괄 변환 기능
async function convertNames(findName, replaceName) {
  if (!findName.trim()) {
    $("nameConvertStatus").textContent = "찾을 텍스트를 입력하세요";
    $("nameConvertStatus").className = "convertStatus error";
    return;
  }

  $("nameConvertStatus").textContent = "대상 확인 중...";
  $("nameConvertStatus").className = "convertStatus";

  const pattern = new RegExp(escapeRegExp(findName), "g");
  const candidates = Array.from(state.nodes.values())
    .filter((bookmark) => !bookmark.isFolder && bookmark.title && bookmark.title.includes(findName))
    .map((bookmark) => ({
      ...bookmark,
      newTitle: bookmark.title.replace(pattern, replaceName)
    }))
    .filter((bookmark) => bookmark.newTitle !== bookmark.title);

  if (candidates.length === 0) {
    $("nameConvertStatus").textContent = "일치하는 북마크가 없습니다";
    $("nameConvertStatus").className = "convertStatus";
    return;
  }

  const confirmed = window.confirm(buildBulkPreview("Title bulk replace preview", candidates));
  if (!confirmed) {
    $("nameConvertStatus").textContent = "변환 취소됨";
    $("nameConvertStatus").className = "convertStatus";
    return;
  }

  $("nameConvertStatus").textContent = "변환 중...";

  let count = 0;
  let errors = 0;

  try {
    for (const bookmark of candidates) {
      try {
        await chrome.bookmarks.update(bookmark.id, { title: bookmark.newTitle });
        const cached = state.nodes.get(bookmark.id);
        if (cached) cached.title = bookmark.newTitle;
        count++;
      } catch (error) {
        console.error(`Failed to update bookmark ${bookmark.id}:`, error);
        errors++;
      }
    }

    if (errors > 0) {
      $("nameConvertStatus").textContent = `${count}개 변환됨, ${errors}개 실패`;
      $("nameConvertStatus").className = "convertStatus error";
    } else {
      $("nameConvertStatus").textContent = `✓ ${count}개 제목이 성공적으로 변환되었습니다`;
      $("nameConvertStatus").className = "convertStatus success";
      
      // 현재 검색이 있으면 다시 실행
      if (state.lastQuery) {
        setTimeout(() => doSearch(state.lastQuery), 500);
      }
    }

    // 3초 후 메시지 지우기
    setTimeout(() => {
      $("nameConvertStatus").textContent = "";
      $("nameConvertStatus").className = "convertStatus";
    }, 3000);

  } catch (error) {
    console.error("Name conversion error:", error);
    $("nameConvertStatus").textContent = "오류 발생: " + error.message;
    $("nameConvertStatus").className = "convertStatus error";
  }
}

// 비교용 URL 정규화 (너무 과하게 안 하고, 기본만 처리)
function normalizeUrlForCompare(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    u.hash = "";
    // 쿼리까지 없애면 YouTube 등에서 의미가 바뀌므로 남겨 둔다.
    // trailing slash 정리
    if (u.pathname !== "/" && u.pathname.endsWith("/")) {
      u.pathname = u.pathname.replace(/\/+$/, "");
    }
    return u.toString();
  } catch {
    return url;
  }
}

async function buildIndex() {
  const tree = await chrome.bookmarks.getTree();
  state.nodes.clear();
  state.parent.clear();
  state.pathCache.clear();

  const walk = (node) => {
    const isFolder = !node.url;
    state.nodes.set(node.id, {
      id: node.id,
      parentId: node.parentId ?? null,
      title: node.title ?? "",
      url: node.url ?? null,
      dateAdded: node.dateAdded ?? 0,
      dateGroupModified: node.dateGroupModified ?? 0,
      isFolder
    });
    if (node.parentId) state.parent.set(node.id, node.parentId);
    if (node.children && node.children.length) {
      for (const child of node.children) walk(child);
    }
  };

  for (const root of tree) walk(root);

  state.ready = true;
  $("status").textContent = "Ready. Search to see results with folder paths.";
}

function getBreadcrumbForNodeId(nodeId) {
  if (state.pathCache.has(nodeId)) return state.pathCache.get(nodeId);

  const parts = [];
  const cur = state.nodes.get(nodeId);
  let pid = cur?.parentId ?? null;

  while (pid && state.nodes.has(pid)) {
    const p = state.nodes.get(pid);
    if (p && p.title) parts.push(p.title);
    pid = p.parentId ?? null;
  }

  parts.reverse();
  const breadcrumb = parts.length ? parts.join(" / ") : "(Unknown folder)";
  state.pathCache.set(nodeId, breadcrumb);
  return breadcrumb;
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    $("mode").textContent = "Copied";
    setTimeout(() => ($("mode").textContent = ""), 800);
  } catch {
    $("mode").textContent = "Copy failed";
    setTimeout(() => ($("mode").textContent = ""), 1000);
  }
}

function createActionButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderResultCard(bookmark) {
  const isFolder = !bookmark.url;
  const breadcrumb = getBreadcrumbForNodeId(bookmark.id);

  const card = document.createElement("div");
  card.className = "card";
  card.dataset.bookmarkId = bookmark.id;

  const rowTop = document.createElement("div");
  rowTop.className = "rowTop";

  const content = document.createElement("div");
  content.className = "resultContent";

  const title = document.createElement("p");
  title.className = "bmTitle";
  title.textContent = bookmark.title || (isFolder ? "(Folder)" : "(Untitled)");
  content.appendChild(title);

  if (!isFolder) {
    const url = document.createElement("p");
    url.className = "bmUrl";
    url.textContent = bookmark.url;
    content.appendChild(url);
  }

  const type = document.createElement("div");
  type.className = "pill";
  type.textContent = isFolder ? "Folder" : "Bookmark";

  rowTop.append(content, type);

  const path = document.createElement("div");
  path.className = "path";
  const pathLabel = document.createElement("span");
  pathLabel.textContent = "Folder:";
  path.append(pathLabel, document.createTextNode(breadcrumb));

  const actions = document.createElement("div");
  actions.className = "actions";

  if (!isFolder) {
    actions.append(
      createActionButton("Open", "openBtn", async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
          await chrome.tabs.update(tab.id, { url: bookmark.url });
        } else {
          await chrome.tabs.create({ url: bookmark.url });
        }
      }),
      createActionButton("Open New Tab", "openBtn", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await chrome.tabs.create({ url: bookmark.url, active: false });
        $("mode").textContent = "Tab opened";
        setTimeout(() => ($("mode").textContent = ""), 800);
      })
    );
  }

  actions.append(
    createActionButton(isFolder ? "Copy folder path" : "Copy URL", "copyBtn", () => {
      copyToClipboard(isFolder ? breadcrumb : bookmark.url);
    }),
    createActionButton("Copy path", "copyBtn", () => {
      copyToClipboard(breadcrumb);
    }),
    createActionButton("Edit", "editBtn", () => editBookmark(bookmark.id)),
    createActionButton("Move", "moveBtn", () => moveBookmark(bookmark.id)),
    createActionButton("Delete", "deleteBtn", () => deleteBookmark(bookmark.id))
  );

  card.append(rowTop, path, actions);
  return card;
}

function clearResults() {
  $("results").replaceChildren();
}

function renderEmpty(message) {
  const empty = document.createElement("div");
  empty.className = "empty";
  empty.textContent = message;
  $("results").replaceChildren(empty);
}

async function doSearch(rawQuery) {
  const query = normalizeWhitespace(rawQuery);
  state.lastQuery = query;

  if (!state.ready) {
    $("status").textContent = "Index not ready yet…";
    return;
  }

  clearResults();
  state.lastUrlResults = [];
  $("openAllBtn").disabled = true;

  if (!query) {
    $("status").textContent = "Type a keyword to search bookmarks.";
    renderEmpty("Search by title, URL, or folder context.");
    return;
  }

  $("status").textContent = `Searching: "${query}" …`;

  const queryLower = query.toLowerCase();
  const matches = Array.from(state.nodes.values()).filter((node) => {
    const title = (node.title || "").toLowerCase();
    const url = (node.url || "").toLowerCase();

    if (state.searchScope === "title") {
      return title.includes(queryLower);
    }

    if (state.searchScope === "url") {
      return Boolean(node.url) && url.includes(queryLower);
    }

    return title.includes(queryLower) || url.includes(queryLower);
  });

  const urlItems = matches.filter(m => !!m.url);
  const folderItems = state.searchScope === "url" ? [] : matches.filter(m => !m.url);
  const results = [...urlItems, ...folderItems];

  $("status").textContent = `${results.length} result(s).`;

  if (results.length === 0) {
    renderEmpty("No bookmarks matched. Try a broader keyword.");
    return;
  }

  // URL 북마크 결과를 state에 저장 (Open All 용)
  state.lastUrlResults = urlItems.slice(); // 얕은 복사
  $("openAllBtn").disabled = state.lastUrlResults.length === 0;

  // 정렬 적용
  const sortedResults = sortResults(results);

  const frag = document.createDocumentFragment();

  for (const r of sortedResults) {
    frag.appendChild(renderResultCard(r));
  }

  $("results").appendChild(frag);
}

// Open All: 현재 탭 URL을 제외하고 모든 URL 북마크를 새 탭으로 연다
async function openAllResultsExceptCurrent() {
  if (!state.lastUrlResults.length) return;

  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const currentUrlNorm = normalizeUrlForCompare(currentTab?.url || "");

  const targets = state.lastUrlResults.filter(b => {
    const norm = normalizeUrlForCompare(b.url || "");
    return norm && norm !== currentUrlNorm;
  });

  if (!targets.length) {
    $("mode").textContent = "No other URLs to open";
    setTimeout(() => ($("mode").textContent = ""), 1000);
    return;
  }

  // 한 번에 여러 탭 생성
  for (const b of targets) {
    await chrome.tabs.create({ url: b.url, active: false });
  }

  $("mode").textContent = `Opened ${targets.length} tab(s)`;
  setTimeout(() => ($("mode").textContent = ""), 1200);
}

function debounce(fn, ms) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

(async function main() {
  $("clearBtn").addEventListener("click", () => {
    $("q").value = "";
    doSearch("");
    $("q").focus();
  });

  $("openAllBtn").addEventListener("click", () => {
    openAllResultsExceptCurrent();
  });

  $("sortSelect").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    // 현재 검색결과 다시 렌더링
    if (state.lastQuery) {
      doSearch(state.lastQuery);
    }
  });

  $("searchScope").addEventListener("change", (e) => {
    state.searchScope = e.target.value;
    doSearch($("q").value);
  });

  // URL 변환 패널 토글
  $("urlConvertToggle").addEventListener("click", () => {
    const panel = $("urlConvertPanel");
    if (panel.style.display === "none") {
      panel.style.display = "block";
      $("findUrl").focus();
    } else {
      panel.style.display = "none";
    }
  });

  $("closeConvert").addEventListener("click", () => {
    $("urlConvertPanel").style.display = "none";
  });

  $("convertBtn").addEventListener("click", () => {
    const findUrl = $("findUrl").value.trim();
    const replaceUrl = $("replaceUrl").value; // 빈 칸 허용 (삭제 기능)
    convertUrls(findUrl, replaceUrl);
  });

  // Enter 키로도 변환 가능
  $("findUrl").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      const findUrl = $("findUrl").value.trim();
      const replaceUrl = $("replaceUrl").value; // 빈 칸 허용
      if (findUrl) convertUrls(findUrl, replaceUrl);
    }
  });

  $("replaceUrl").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      const findUrl = $("findUrl").value.trim();
      const replaceUrl = $("replaceUrl").value; // 빈 칸 허용
      if (findUrl) convertUrls(findUrl, replaceUrl);
    }
  });

  // Name Converter 패널 토글
  $("nameConvertToggle").addEventListener("click", () => {
    const panel = $("nameConvertPanel");
    if (panel.style.display === "none") {
      panel.style.display = "block";
      $("findName").focus();
    } else {
      panel.style.display = "none";
    }
  });

  $("closeNameConvert").addEventListener("click", () => {
    $("nameConvertPanel").style.display = "none";
  });

  $("convertNameBtn").addEventListener("click", () => {
    const findName = $("findName").value.trim();
    const replaceName = $("replaceName").value; // 빈 칸 허용
    convertNames(findName, replaceName);
  });

  // Enter 키로도 변환 가능
  $("findName").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      const findName = $("findName").value.trim();
      const replaceName = $("replaceName").value;
      if (findName) convertNames(findName, replaceName);
    }
  });

  $("replaceName").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      const findName = $("findName").value.trim();
      const replaceName = $("replaceName").value;
      if (findName) convertNames(findName, replaceName);
    }
  });

  const debounced = debounce((v) => doSearch(v), 180);
  $("q").addEventListener("input", (e) => debounced(e.target.value));

  await buildIndex();
  $("q").focus();
})();
