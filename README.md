<p align="center">
  <img src="build/icon.png" alt="" width="112">
</p>

<h1 align="center">Edukors Graph Editor</h1>

<p align="center">
  A visual <em>builder</em> that runs on your computer, for creating and editing adaptive courses<br>
  in the <a href="https://github.com/mgarlabx/edukors_graph">Edukors Graph</a> format.<br>
  More information at <a href="https://edukors.org/graph/"><strong>edukors.org/graph</strong></a>.
</p>

<p align="center">
  <a href="https://apps.microsoft.com/detail/9N0N0P3GVRCK"><img src="https://img.shields.io/badge/Download-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows"></a>
  <a href="https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-mac.dmg"><img src="https://img.shields.io/badge/Download-macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for Mac"></a>
  <a href="https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.AppImage"><img src="https://img.shields.io/badge/Download-Linux-E95420?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/mgarlabx/edukors_graph_editor/releases/latest"><img src="https://img.shields.io/github/v/release/mgarlabx/edukors_graph_editor?label=latest" alt="Latest release"></a>
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center">
  <sub>Free, for Windows 10/11 (x64), macOS 11+ (Apple Silicon and Intel) and Linux (x64, AppImage). See <a href="#download">Download</a> for the details.</sub>
</p>

## Part of Edukors.org

[Edukors.org](https://edukors.org) is a project of open tools for teaching and learning. The Graph Editor is its course builder: made for teachers and course authors who want adaptive courses without depending on an online service or writing code.

The Edukors editors form a **suite of three free apps** for teachers, each for one kind of material: **documents**, **presentations** and **adaptive courses**. They run on your computer, are installed separately, and share the AI accounts you connect, so signing in once serves all three.

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>📝 <a href="https://github.com/mgarlabx/edukors_text_editor">Text Editor</a></h3>
      For documents laid out like Word's, opening and saving DOCX, Markdown, text and PDF.
    </td>
    <td width="33%" valign="top">
      <h3>🎞️ <a href="https://github.com/mgarlabx/edukors_slides_editor">Slides Editor</a></h3>
      For presentations, exported as a single HTML file that opens offline.
    </td>
    <td width="33%" valign="top">
      <h3>🗺️ Graph Editor</h3>
      <strong>This app</strong>, for adaptive courses in the Edukors Graph format.
    </td>
  </tr>
</table>

### The Edukors Graph standard

[Edukors Graph](https://github.com/mgarlabx/edukors_graph) is an open standard for adaptive courses. The idea is an old one in education: give each student what they need, taking into account what they already know. To do this, the course is described as a graph. The **nodes** are what the student sees: a text, a video, a quiz, a writing task assessed by AI. The **edges** say where they go next, based on what they have done so far. Students who pass the quiz move on; those who don't receive a different explanation before trying again.

```mermaid
flowchart LR
    A["📖 Text<br/>Fractions"] --> B["❓ Quiz"]
    B -- "≥ 70% correct" --> C["🎬 Video<br/>Next topic"]
    B -- "< 70%" --> D["💡 Text<br/>Another explanation"]
    D --> B
```

The entire course fits in a single JSON file, and the project is made up of three pieces built around that file:

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>📐 Schema</h3>
      Defines the course format, and the rules a valid course follows.
    </td>
    <td width="33%" valign="top">
      <h3>🛠️ Builder</h3>
      <strong>This editor</strong>, in which courses are created and edited.
    </td>
    <td width="33%" valign="top">
      <h3>▶️ Player</h3>
      A server that delivers courses to students, including inside a learning management system (via LTI 1.3).
    </td>
  </tr>
</table>

The schema, the player and the [sample courses](https://github.com/mgarlabx/edukors_graph/blob/main/samples/samples.README.md) live in the [edukors_graph](https://github.com/mgarlabx/edukors_graph) repository, whose [README](https://github.com/mgarlabx/edukors_graph#readme) explains the standard in full. In this editor you see the course as a map and build or adjust it with your own hands, with an AI assistant alongside if you wish. Export gives the course file itself (`.egf`), which the player opens without any conversion.

## What it is for

The editor was made for teachers and course authors. With it you can:

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>🗺️ Design</h3>
      Design the course path, deciding what the student sees and where they go after each activity.
    </td>
    <td width="33%" valign="top">
      <h3>✍️ Write</h3>
      Write the content of each step, in the course's languages.
    </td>
    <td width="33%" valign="top">
      <h3>✅ Check</h3>
      Check that the course is correct before publishing it.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h3>🎓 Preview</h3>
      Take the course as if you were a student, to see what they will see.
    </td>
    <td width="33%" valign="top">
      <h3>🤖 Ask the AI</h3>
      Ask an AI assistant to create or change parts of the course for you.
    </td>
    <td width="33%" valign="top">
      <h3>📦 Export</h3>
      Produce the course file for the player (<code>.egf</code>), or a single HTML file that runs the course on its own, with no server.
    </td>
  </tr>
</table>

## How it works

**The map.** The course appears on screen as a graph, in the style of tools like n8n: each activity is a box, and the arrows show the possible paths. You can drag, connect, copy and automatically arrange the boxes.

**The inspector.** When you click a box, the side panel shows its content in a form tailored to the type of activity. The rules for each path ("if at least 70% of the quiz was correct") are built from menus, with no need to write code.

**Validation.** The editor checks the course as you work, using the same rules as the repository, and points out each problem right where it is.

**The EGF tab.** If you prefer, you can edit the course file directly in its own tab, which stays in sync with the map.

**The content editor.** The text of a step, or the prompt of an AI step, opens in a full-screen editor with a formatting bar, in Markdown or HTML, one tab per language.

**The preview.** You take the course as a student, using the project's own player. AI activities (generated texts and assessments) work for real when you provide an [OpenRouter](https://openrouter.ai) key, which is kept encrypted by the system (the Keychain on the Mac, the user's data protection on Windows, the desktop's keyring on Linux) and never handed to the page. Without the key, the preview runs in a reduced mode, and you choose the assessment results yourself.

**Course tabs.** Several courses can be open at the same time, and you can copy activities from one to another.

**The AI assistant.** A panel on the right provides an AI assistant that reads the open course and changes it on request: it writes steps, connects paths, translates, validates and fixes. Each change is one undo step, and there is a *Plan* mode that only reads and proposes. The assistant runs on **Claude Code** or **Codex**, installed on your computer, with an AI account you connect in the editor; accounts, skills and conversations are those of the shared Edukors interface (Edukors Common), the same as in the other Edukors apps on the same computer. Each course keeps its own conversations.

**Export.** **Export** in the toolbar writes the course for the player, `course.egf` (Edukors Graph Format: the course's JSON under its own extension), or a single HTML file that runs the course on its own, with no server. Both are written next to the course, with its name.

**Files.** Each course is saved in a single file, `course.egrx`: a package with the course (as in the `.egf`, with the position of each box on the map), the AI conversations about it and their history. Save writes `.egrx` only. An `.egf` (or an older `.json` course) opens as an import: you see it as it is, and saving it creates its `.egrx`, never changing the original. The format is described in [docs/formats/egrx-v1.md](docs/formats/egrx-v1.md). Version 2.20 and earlier do not open `.egrx`; to take a course back to them, export it as `.egf`.

The teacher's guide explains how to use the editor step by step, in [Portuguese](docs/teacher-guide.md), [English](docs/teacher-guide.en.md) and [Spanish](docs/teacher-guide.es.md). The app shows it under Help → Full guide, in the interface's language; the three files are bundled with it, so keep them in step.

## Download

Choose the version for your system. The macOS version is signed and notarized by Apple, and the Windows version is approved by Microsoft and distributed through the Microsoft Store.

| System | Download | Requirements |
| --- | --- | --- |
| **Windows** | [Microsoft Store](https://apps.microsoft.com/detail/9N0N0P3GVRCK) | Windows 10 or 11, 64-bit (x64) |
| | [Edukors-Graph-Editor-windows.exe](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-windows.exe) | The same, for schools that block the Microsoft Store |
| **macOS** | [Edukors-Graph-Editor-mac.dmg](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-mac.dmg) | macOS 11 or later, Apple Silicon or Intel |
| **Linux** | [Edukors-Graph-Editor-linux.AppImage](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.AppImage) | 64-bit (x64) |
| | [Edukors-Graph-Editor-linux.deb](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.deb) | Optional, for Debian, Ubuntu (22.04 or later), Mint and their relatives |

The links always give the latest version; every version is on the [releases](https://github.com/mgarlabx/edukors_graph_editor/releases) page, and the [CHANGELOG](CHANGELOG.md) says what changed in each.

**On Windows**, it is available in the Microsoft Store: open the editor's page in the store and click **Install**. Does your school block the Microsoft Store? Download the `.exe` installer. Outside the store, Windows may still show security warnings, even though the app is approved: in the browser, keep the file; on the **Windows protected your PC** warning, click **More info** and then **Run anyway**. If Windows says it *blocked* the installer, with no such button, the computer has Smart App Control turned on or a policy that only allows signed programs; see [section 2 of the teacher's guide](docs/teacher-guide.en.md#2-install-and-open).

**On macOS**, a `.dmg` file, notarized by Apple. Open the file and drag the app into the **Applications** folder.

**On Linux**, an `.AppImage` file. Make the file executable (`chmod +x`) and open it, no installation needed. On Debian, Ubuntu and their relatives, the `.deb` is an alternative that adds the editor to the applications menu and opens `.egrx` and `.egf` files with a double click: `sudo apt install ./Edukors-Graph-Editor-linux.deb` (it asks for your password).

**Help and terms of use.** Help opens a quick guide, the full teacher's guide and the [terms of use](docs/terms-of-use.en.md) (the MIT license, explained), which the editor asks you to accept the first time it opens.

**Updates.** When a new version is out, the editor says so and links to its download; from the Microsoft Store, updates come through the store. **From version 2.20:** download this version and install it over the old one; your settings, AI settings and skills, recent files and accepted terms come along on its first start (the OpenRouter key is asked for again), and the 2.20 data stays where it was.

**Optional: AI in the preview.** Create a key at [OpenRouter](https://openrouter.ai) and paste it into **Settings → Preview AI** (⌘, on the Mac, Ctrl+, on Windows and Linux).

**Optional: the AI assistant.** Install [Claude Code](https://claude.com/claude-code) (`claude`) or [Codex](https://developers.openai.com/codex/cli/) (`codex`) on your computer; the editor never downloads them for you. Then, in the assistant's panel, add an AI account and sign in: the provider's page opens in the browser. The accounts are shared with the other Edukors apps on this computer.

> The assistant signs in with your own personal account in the chosen service, which works for people using the editor on their own computer. Distributing the app to other people may call for a different kind of authentication, depending on the service; see [docs/distribution.md](docs/distribution.md).

**First steps.** Download the [sample courses](https://github.com/mgarlabx/edukors_graph/tree/main/samples) of the Edukors Graph repository (`.egf` files, explained in its [samples README](https://github.com/mgarlabx/edukors_graph/blob/main/samples/samples.README.md)) and open them in the editor: they are the quickest way to see how a course is put together. They also run, with a short video each, at [edukors.org/graph](https://edukors.org/graph/).

## Building from source

Requirements: [Node.js](https://nodejs.org) 22.12 or later, npm and git (Edukors Common is installed from its GitHub repository).

```sh
git clone https://github.com/mgarlabx/edukors_graph_editor.git
cd edukors_graph_editor
npm ci
npm start
```

`npm start` builds the editor into `dist/` and opens it in Electron. `npm run package` builds this system's installers into `release/` (on the Mac, universal with `npm run package -- --universal`); a local Mac build is signed only when a Developer ID certificate is in the keychain. The published installers, for all three systems, are built on GitHub by the release workflow that runs when a version tag is pushed; signing, notarization, releases and the Microsoft Store package are described in [docs/distribution.md](docs/distribution.md).

## Project status

The editor is experimental, like the Edukors Graph standard itself, and the course format may still change. It runs on macOS (universal: Apple Silicon and Intel), signed and notarized by Apple, on Windows (x64), signed through the Microsoft Store (the installer on GitHub is not signed), and on Linux (x64).

## For developers

The app is built with [Electron](https://www.electronjs.org) and React on [Edukors Common](https://github.com/mgarlabx/edukors_common_ux), the shared foundation of the Edukors apps, which provides the window, toolbar, tabs, files, settings, help, update notice and the AI assistant. The Graph's main process is in `src/main/` and its part of the page in `src/common/`. The code structure, tests and known limitations are described in [docs/development.md](docs/development.md) (in Portuguese), and signing, notarization, the installers and the Microsoft Store package in [docs/distribution.md](docs/distribution.md). Tests run with `npm test`, and `npm run update-assets` updates the schema from the [edukors_graph](https://github.com/mgarlabx/edukors_graph) repository and says what changed in the code the editor has its own version of (the player, the map viewer, the validator); the editor's player and viewer are its own code, never overwritten.

## License

[MIT](LICENSE.md). Copyright (c) 2026 Edukors.org - Maurício Garcia.
