# Browser Extensions

Small Chromium extensions for daily browser workflows. Each extension is local-first, compact, and follows the shared UI direction in [`EXTENSION_DESIGN_GUIDE.md`](EXTENSION_DESIGN_GUIDE.md).

## Extensions

| Extension | Purpose |
| --- | --- |
| `bookmark-search` | Search bookmarks with folder paths and batch-edit bookmark URLs or names. |
| `color-mode-switcher` | Apply per-site default, light, or dark color mode overrides. |
| `site-data-reset` | Reset cookies, cache, and storage for the current site origin only. |
| `cookie-cleaner` | Clear browser data while keeping a protected domain list. |
| `drag-link` | Open links that overlap the last dragged page area. |
| `transcript-downloader` | Download YouTube transcripts from supported video pages. |

## Install

1. Open `chrome://extensions`, `brave://extensions`, or `edge://extensions`.
2. Enable developer mode.
3. Choose `Load unpacked`.
4. Select the extension folder you want to use.

## Design

The shared style is bright, sharp, compact, and utility-first:

- 6px or smaller radius.
- No emoji-based controls.
- No duplicate status/count display.
- Button text must never overflow its container.
- Disabled or default modes must not affect websites.

