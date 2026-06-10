(function () {
  const THEME_STYLE_ID = 'color-mode-switcher-theme';
  const ADJUSTED_ATTR = 'data-cms-adjusted-color';
  const PREV_COLOR_ATTR = 'data-cms-prev-color';
  const PREV_PRIORITY_ATTR = 'data-cms-prev-color-priority';
  const ACTIVE_CLASS = 'cms-color-mode-active';
  const LIGHT_CLASS = 'cms-theme-light';
  const DARK_CLASS = 'cms-theme-dark';
  const MEDIA_QUERY = '(prefers-color-scheme: dark)';
  const MUTATION_DELAY_MS = 120;
  const MAX_ELEMENTS_PER_PASS = 1800;

  const palettes = {
    light: {
      bg: '#f8fafc',
      surface: '#ffffff',
      surfaceAlt: '#f1f5f9',
      surfaceMuted: '#e5e7eb',
      text: '#111827',
      textMuted: '#374151',
      border: '#cbd5e1',
      link: '#1d4ed8',
      linkHover: '#1e40af',
      codeBg: '#eef2f7',
      controlBg: '#ffffff',
      controlText: '#111827',
      selectionBg: '#bfdbfe',
      selectionText: '#0f172a'
    },
    dark: {
      bg: '#0f172a',
      surface: '#111827',
      surfaceAlt: '#1f2937',
      surfaceMuted: '#334155',
      text: '#f8fafc',
      textMuted: '#d1d5db',
      border: '#475569',
      link: '#93c5fd',
      linkHover: '#bfdbfe',
      codeBg: '#020617',
      controlBg: '#1f2937',
      controlText: '#f8fafc',
      selectionBg: '#1d4ed8',
      selectionText: '#ffffff'
    }
  };

  let currentSettings = null;
  let observer = null;
  let mutationTimer = null;
  let mediaQueryList = null;
  let mediaListener = null;

  function resolveMode(mode) {
    if (mode === 'system') {
      return globalThis.matchMedia && matchMedia(MEDIA_QUERY).matches ? 'dark' : 'light';
    }

    return mode === 'dark' ? 'dark' : 'light';
  }

  function getThemeCss() {
    return `
      html.${ACTIVE_CLASS} {
        background-color: var(--cms-bg) !important;
        color: var(--cms-text) !important;
      }

      html.${LIGHT_CLASS} {
        color-scheme: light !important;
        --cms-bg: ${palettes.light.bg};
        --cms-surface: ${palettes.light.surface};
        --cms-surface-alt: ${palettes.light.surfaceAlt};
        --cms-surface-muted: ${palettes.light.surfaceMuted};
        --cms-text: ${palettes.light.text};
        --cms-text-muted: ${palettes.light.textMuted};
        --cms-border: ${palettes.light.border};
        --cms-link: ${palettes.light.link};
        --cms-link-hover: ${palettes.light.linkHover};
        --cms-code-bg: ${palettes.light.codeBg};
        --cms-control-bg: ${palettes.light.controlBg};
        --cms-control-text: ${palettes.light.controlText};
        --cms-selection-bg: ${palettes.light.selectionBg};
        --cms-selection-text: ${palettes.light.selectionText};
      }

      html.${DARK_CLASS} {
        color-scheme: dark !important;
        --cms-bg: ${palettes.dark.bg};
        --cms-surface: ${palettes.dark.surface};
        --cms-surface-alt: ${palettes.dark.surfaceAlt};
        --cms-surface-muted: ${palettes.dark.surfaceMuted};
        --cms-text: ${palettes.dark.text};
        --cms-text-muted: ${palettes.dark.textMuted};
        --cms-border: ${palettes.dark.border};
        --cms-link: ${palettes.dark.link};
        --cms-link-hover: ${palettes.dark.linkHover};
        --cms-code-bg: ${palettes.dark.codeBg};
        --cms-control-bg: ${palettes.dark.controlBg};
        --cms-control-text: ${palettes.dark.controlText};
        --cms-selection-bg: ${palettes.dark.selectionBg};
        --cms-selection-text: ${palettes.dark.selectionText};
      }

      html.${ACTIVE_CLASS},
      html.${ACTIVE_CLASS} body {
        background: var(--cms-bg) !important;
        color: var(--cms-text) !important;
      }

      html.${ACTIVE_CLASS} :where(main, article, section, header, footer, nav, aside, dialog, table, thead, tbody, tfoot, tr) {
        background-color: var(--cms-surface) !important;
        border-color: var(--cms-border) !important;
      }

      html.${ACTIVE_CLASS} :where([role="button"], button, input, textarea, select) {
        background-color: var(--cms-control-bg) !important;
        color: var(--cms-control-text) !important;
        border-color: var(--cms-border) !important;
        caret-color: var(--cms-control-text) !important;
      }

      html.${ACTIVE_CLASS} :where(h1, h2, h3, h4, h5, h6, p, li, dt, dd, label, legend, caption, th, td, blockquote, figcaption, summary) {
        color: var(--cms-text) !important;
      }

      html.${ACTIVE_CLASS} :where(small, time, mark, output, code, kbd, samp) {
        color: var(--cms-text-muted) !important;
      }

      html.${ACTIVE_CLASS} :where(pre, code, kbd, samp) {
        background-color: var(--cms-code-bg) !important;
        border-color: var(--cms-border) !important;
      }

      html.${ACTIVE_CLASS} :where(a, a:visited) {
        color: var(--cms-link) !important;
      }

      html.${ACTIVE_CLASS} :where(a:hover, a:focus-visible) {
        color: var(--cms-link-hover) !important;
      }

      html.${ACTIVE_CLASS} :where(hr, fieldset) {
        border-color: var(--cms-border) !important;
      }

      html.${ACTIVE_CLASS} ::placeholder {
        color: var(--cms-text-muted) !important;
        opacity: 1 !important;
      }

      html.${ACTIVE_CLASS} ::selection {
        background: var(--cms-selection-bg) !important;
        color: var(--cms-selection-text) !important;
      }

      html.${ACTIVE_CLASS} :where(img, video, picture, canvas, iframe, svg) {
        filter: none !important;
      }
    `;
  }

  function ensureStyle() {
    let style = document.getElementById(THEME_STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = THEME_STYLE_ID;
      style.textContent = getThemeCss();
      (document.head || document.documentElement).appendChild(style);
    }
  }

  function removeStyle() {
    const style = document.getElementById(THEME_STYLE_ID);
    if (style) {
      style.remove();
    }
  }

  function setThemeClasses(resolvedMode) {
    const html = document.documentElement;
    const body = document.body;
    const classTargets = [html, body].filter(Boolean);

    for (const target of classTargets) {
      target.classList.remove(LIGHT_CLASS, DARK_CLASS);
      target.classList.add(ACTIVE_CLASS, resolvedMode === 'dark' ? DARK_CLASS : LIGHT_CLASS);
    }

    html.style.colorScheme = resolvedMode;
    html.dataset.colorModeSwitcher = resolvedMode;
  }

  function clearThemeClasses() {
    const html = document.documentElement;
    const body = document.body;
    const classTargets = [html, body].filter(Boolean);

    for (const target of classTargets) {
      target.classList.remove(ACTIVE_CLASS, LIGHT_CLASS, DARK_CLASS);
    }

    html.style.colorScheme = '';
    delete html.dataset.colorModeSwitcher;
  }

  function parseColor(value) {
    if (!value || value === 'transparent') {
      return null;
    }

    const rgbMatch = value.match(/rgba?\(([^)]+)\)/i);
    if (!rgbMatch) {
      return null;
    }

    const parts = rgbMatch[1].split(',').map((part) => part.trim());
    const r = Number.parseFloat(parts[0]);
    const g = Number.parseFloat(parts[1]);
    const b = Number.parseFloat(parts[2]);
    const a = parts[3] === undefined ? 1 : Number.parseFloat(parts[3]);

    if ([r, g, b, a].some((part) => Number.isNaN(part))) {
      return null;
    }

    return { r, g, b, a };
  }

  function channelToLinear(channel) {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  }

  function luminance(color) {
    return (0.2126 * channelToLinear(color.r)) + (0.7152 * channelToLinear(color.g)) + (0.0722 * channelToLinear(color.b));
  }

  function contrastRatio(foreground, background) {
    const light = Math.max(luminance(foreground), luminance(background));
    const dark = Math.min(luminance(foreground), luminance(background));
    return (light + 0.05) / (dark + 0.05);
  }

  function hexToColor(hex) {
    const normalized = hex.replace('#', '');
    return {
      r: Number.parseInt(normalized.slice(0, 2), 16),
      g: Number.parseInt(normalized.slice(2, 4), 16),
      b: Number.parseInt(normalized.slice(4, 6), 16),
      a: 1
    };
  }

  function getEffectiveBackground(element, fallback) {
    let current = element;
    while (current && current.nodeType === Node.ELEMENT_NODE) {
      const color = parseColor(getComputedStyle(current).backgroundColor);
      if (color && color.a > 0.05) {
        return color;
      }
      current = current.parentElement;
    }
    return hexToColor(fallback);
  }

  function shouldSkipElement(element) {
    const tagName = element.tagName;
    if (!tagName) {
      return true;
    }

    return [
      'SCRIPT',
      'STYLE',
      'NOSCRIPT',
      'TEMPLATE',
      'META',
      'LINK',
      'IMG',
      'VIDEO',
      'PICTURE',
      'CANVAS',
      'IFRAME',
      'SVG',
      'PATH'
    ].includes(tagName);
  }

  function hasTextSurface(element) {
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY', 'LABEL'].includes(element.tagName)) {
      return true;
    }

    return Boolean(element.textContent && element.textContent.trim());
  }

  function chooseReadableColor(background, mode) {
    const palette = palettes[mode];
    const candidates = [
      hexToColor(palette.text),
      hexToColor(mode === 'dark' ? '#ffffff' : '#000000'),
      hexToColor(mode === 'dark' ? palette.linkHover : palette.link),
      hexToColor(mode === 'dark' ? '#fef3c7' : '#172554')
    ];

    let best = candidates[0];
    let bestRatio = 0;
    for (const candidate of candidates) {
      const ratio = contrastRatio(candidate, background);
      if (ratio > bestRatio) {
        best = candidate;
        bestRatio = ratio;
      }
    }

    return `rgb(${best.r}, ${best.g}, ${best.b})`;
  }

  function restoreAdjustedColors(root = document) {
    const adjusted = root.querySelectorAll ? root.querySelectorAll(`[${ADJUSTED_ATTR}]`) : [];
    for (const element of adjusted) {
      const previousColor = element.getAttribute(PREV_COLOR_ATTR);
      const previousPriority = element.getAttribute(PREV_PRIORITY_ATTR) || '';
      if (previousColor) {
        element.style.setProperty('color', previousColor, previousPriority);
      } else {
        element.style.removeProperty('color');
      }
      element.removeAttribute(ADJUSTED_ATTR);
      element.removeAttribute(PREV_COLOR_ATTR);
      element.removeAttribute(PREV_PRIORITY_ATTR);
    }
  }

  function adjustElementColor(element, mode, threshold) {
    if (shouldSkipElement(element) || !hasTextSurface(element)) {
      return;
    }

    const computedStyle = getComputedStyle(element);
    const foreground = parseColor(computedStyle.color);
    if (!foreground || foreground.a < 0.1) {
      return;
    }

    const background = getEffectiveBackground(element, palettes[mode].bg);
    if (contrastRatio(foreground, background) >= threshold) {
      return;
    }

    if (!element.hasAttribute(ADJUSTED_ATTR)) {
      element.setAttribute(PREV_COLOR_ATTR, element.style.getPropertyValue('color'));
      element.setAttribute(PREV_PRIORITY_ATTR, element.style.getPropertyPriority('color'));
    }

    element.style.setProperty('color', chooseReadableColor(background, mode), 'important');
    element.setAttribute(ADJUSTED_ATTR, mode);
  }

  function collectElements(root) {
    const elements = [];

    if (root.nodeType === Node.ELEMENT_NODE) {
      elements.push(root);
    }

    const walkerRoot = root.nodeType === Node.DOCUMENT_NODE ? root.body || root.documentElement : root;
    if (!walkerRoot) {
      return elements;
    }

    const walker = document.createTreeWalker(walkerRoot, NodeFilter.SHOW_ELEMENT);
    let current;
    while ((current = walker.nextNode()) && elements.length < MAX_ELEMENTS_PER_PASS) {
      elements.push(current);
    }

    return elements;
  }

  function adjustContrast(root = document) {
    if (!currentSettings || currentSettings.disabled) {
      return;
    }

    const mode = resolveMode(currentSettings.effectiveMode);
    const threshold = currentSettings.contrastLevel === 'high' ? 7 : 4.5;
    for (const element of collectElements(root)) {
      adjustElementColor(element, mode, threshold);
    }
  }

  function scheduleContrastPass(root = document) {
    clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => adjustContrast(root), MUTATION_DELAY_MS);
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function startObserver() {
    stopObserver();
    observer = new MutationObserver((mutations) => {
      const roots = mutations
        .flatMap((mutation) => Array.from(mutation.addedNodes))
        .filter((node) => node.nodeType === Node.ELEMENT_NODE);

      if (roots.length === 0) {
        return;
      }

      scheduleContrastPass(roots[0]);
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function stopSystemListener() {
    if (mediaQueryList && mediaListener) {
      mediaQueryList.removeEventListener('change', mediaListener);
    }
    mediaQueryList = null;
    mediaListener = null;
  }

  function startSystemListener() {
    stopSystemListener();
    if (!globalThis.matchMedia || currentSettings?.effectiveMode !== 'system') {
      return;
    }

    mediaQueryList = matchMedia(MEDIA_QUERY);
    mediaListener = () => apply(currentSettings);
    mediaQueryList.addEventListener('change', mediaListener);
  }

  function reset() {
    clearTimeout(mutationTimer);
    stopObserver();
    stopSystemListener();
    restoreAdjustedColors(document);
    clearThemeClasses();
    removeStyle();
    currentSettings = null;
  }

  function hasAppliedArtifacts() {
    return Boolean(
      currentSettings
      || document.documentElement.classList.contains(ACTIVE_CLASS)
      || document.getElementById(THEME_STYLE_ID)
      || document.querySelector(`[${ADJUSTED_ATTR}]`)
    );
  }

  function apply(settings) {
    if (!settings || settings.disabled || settings.effectiveMode === 'default') {
      if (hasAppliedArtifacts()) {
        reset();
      }
      currentSettings = null;
      return;
    }

    restoreAdjustedColors(document);
    currentSettings = settings;
    const resolvedMode = resolveMode(settings.effectiveMode);
    ensureStyle();
    setThemeClasses(resolvedMode);
    startSystemListener();
    startObserver();
    scheduleContrastPass(document);
  }

  globalThis.ColorModeThemeEngine = {
    apply,
    reset,
    reanalyze: () => scheduleContrastPass(document)
  };
})();
