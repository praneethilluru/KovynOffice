<p align="center">
  <img src="assets/kovynoffice-logo.svg" alt="KovynOffice Logo" width="112" height="112">
</p>

<h1 align="center">KovynOffice</h1>

<p align="center">
  <strong>Private, offline-first desktop and self-hosted office suite.</strong><br>
  Created by <strong>Praneeth Reddy</strong> · Licensed under <strong>AGPL-3.0-only</strong>
</p>

---

## Overview

**KovynOffice** is a European-minimalist office suite designed for fast, private editing of documents, spreadsheets, presentations, PDFs, and structured data files—locally on your machine or self-hosted with Docker.

- **Zero Telemetry & Offline-First:** Documents stay on your device unless you explicitly opt into a local or self-hosted endpoint.
- **Swiss-Inspired Design System:** Crisp hairline borders, deep-slate + electric indigo palette (`#090D16`, `#0F172A`, `#F8FAFC`, `#4F46E5`, `#818CF8`), glassmorphic dialogs, and **Light / Dark / Midnight** themes.
- **Ask Kovyn (Local-First AI):** Strictly off by default; supports **Ollama** (`http://localhost:11434/v1`), **LM Studio** (`http://localhost:1234/v1`), and optional OpenAI-compatible BYO endpoints.

---

## Architecture

| Layer | Technology | Role |
|---|---|---|
| Desktop Shell | **Electron** (`contextIsolation: true`, `nodeIntegration: false`, sandboxed) | Cross-platform windowing, tabs, native menus, tray, IPC security |
| Workspace UI | **HTML / CSS / Vanilla JS** (`theme-kovyn.css`, `kovyn-ui.js`, `pdf-viewer.js`) | Command Palette, Ask Kovyn, Split View, Focus Mode, PDF Reader & Annotator |
| Format & Feature Engine | **Node.js (`.cjs`)** | RTF/HTML/LaTeX/EPUB/JSON/XML/TSV, Snapshots, Diff, Data Profiler, OOXML Sanitizer |
| Data Bridge | **Python 3** (`desktop/helpers/data_bridge.py`) | Read-only SQLite (`.db`/`.sqlite`) and optional Parquet inspection |
| Core Document Converter | **WebAssembly (Wasm)** | High-fidelity client-side DOCX / XLSX / PPTX / ODF / PDF conversion |

---

## Features

- **Command Palette (`Ctrl+K` / `Cmd+K`):** Fuzzy search across commands, themes, AI presets, Focus Mode, Split View, Snapshots, and templates.
- **Ask Kovyn (Local-First AI):** Summarize, fix grammar & clarity, rewrite tone (Formal / Concise / Technical), generate outlines, explain spreadsheet formulas, and draft speaker notes.
- **Local Version Snapshots:** Timestamped local checkpoints with SHA-256 integrity verification, Restore, and Save Copy.
- **Document Diff & Redline Compare:** Line and word-level LCS diff with highlighted insertions/deletions.
- **Tabbed Multi-Document Workspace & Split View:** Unified tab bar plus side-by-side reference pane.
- **Writer Focus Mode & Reading Analytics:** Distraction-free writing, live word/character counts, reading time, Flesch-Kincaid grade, and word-goal progress ring.
- **Sheets Quick Data Profiler:** Column count, nulls, unique values, min/max/mean/median, duplicate-row removal, and whitespace trimming.
- **Presenter Timer & Speaker Notes View:** Dedicated slide preview, speaker notes, and elapsed timer.
- **Snippet & Formula Library:** Searchable quick-copy blocks for signatures, Markdown tables, LaTeX math, and Excel formulas.
- **Privacy-First Document Sanitizer & Export Presets:** One-click OOXML metadata scrubber (`core.xml`, `app.xml`, comments, revision authors) plus watermarked PDF/HTML export (`CONFIDENTIAL` / `DRAFT`) and UTC timestamp footers.
- **Built-in PDF Reader & Annotation Overlay:** Zoom, page thumbnails, search, persistent local highlight/notes, and Convert-to-DOCX action.
- **Starter Template Gallery:** ATS-Friendly Tech Resume, IEEE-Style Technical Report, Monthly Budget & Expense Tracker, Project Data Dashboard, and Minimalist Pitch Deck.

---

## Supported File Formats

| Category | Formats |
|---|---|
| **Documents & Text** | `DOCX`, `DOC`, `DOCM`, `DOTX`, `ODT`, `RTF`, `TXT`, `MD`, `HTML`/`HTM`, `LaTeX (.tex)`, `EPUB`, `PDF` |
| **Spreadsheets & Data** | `XLSX`, `XLS`, `XLSM`, `XLTX`, `ODS`, `CSV`, `TSV`, `JSON`, `XML`, `SQLite (.db/.sqlite)`, `Parquet (.parquet)` |
| **Presentations & Media** | `PPTX`, `PPT`, `POTX`, `PPSX`, `ODP`, Handout PDF/HTML (2/4/6 slides per page), Chart-to-SVG |

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` / `Cmd+K` | Open Command Palette |
| `Ctrl+N` / `Cmd+N` | New Document |
| `Ctrl+O` / `Cmd+O` | Open File |
| `Ctrl+S` / `Cmd+S` | Save |
| `F12` / `Cmd+Shift+S` | Save As |
| `Ctrl+P` / `Cmd+P` | Print |
| `Ctrl+W` / `Cmd+W` | Close Active Tab |
| `Esc` | Close active overlay or exit Focus Mode |

---

## Ask Kovyn Local AI Setup

Ask Kovyn is **disabled by default**. To enable it locally with zero paid API keys:

### Ollama
```bash
ollama pull llama3.2
ollama serve
```
In KovynOffice → **Ask Kovyn** (`Ctrl+K` / `Cmd+K` → *Ask Kovyn*), click **Ollama (11434)**, enable the checkbox, and click **Save AI Settings**.

### LM Studio
Start LM Studio's local server on port `1234`, then select **LM Studio (1234)** in Ask Kovyn settings (`http://localhost:1234/v1`).

---

## Build & Install

### Prerequisites
- Node.js 20+ (LTS recommended)
- Python 3.10+ (optional: `pip install pyarrow` for Parquet preview)

### Run Tests & Icons
```bash
# Regenerate all platform icons (ICO, ICNS, Linux PNGs, tray templates, DMG background)
node tools/branding/generate-icons.cjs

# Run unit tests
cd desktop
node --test ../tests/desktop/ai.test.cjs ../tests/desktop/formats.test.cjs ../tests/desktop/menu.test.cjs ../tests/desktop/resources.test.cjs ../tests/desktop/tabs-renderer.test.cjs ../tests/desktop/window-chrome.test.cjs ../tests/desktop/kovyn-features.test.cjs
```

### Desktop Packaging (Cross-Platform)
```bash
cd desktop
npm ci

# Windows: NSIS (x64 & ia32) + Portable (.exe)
npm run package:windows

# Linux: AppImage (x64 & arm64), .deb, .rpm, .tar.gz
npm run package:linux

# macOS: Styled .dmg & .zip (arm64 & x64)
npm run package:mac
```

Automated builds are configured in [`.github/workflows/build-release.yml`](.github/workflows/build-release.yml) for tag pushes (`v*`) and manual workflow dispatch.

### Self-Hosted Docker
```bash
cp .env.example .env
# Edit .env to optionally configure local/self-hosted AI
cd deploy/server && docker compose up -d
```

---

## License & Attribution

KovynOffice is released under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE) for full license terms and legally preserved upstream copyright notices.

Created and maintained by **Praneeth Reddy** — [`praneethilluru/KovynOffice`](https://github.com/praneethilluru/KovynOffice).
