# Changelog

Each version has its own section, written before the tag, **always in English**: its text goes to the release page on GitHub (`scripts/release-notes.mjs`). A section changed after the release does not reach that page.

## 26.12.31

- **Storage, in place of State:** the button on the top bar is now **Storage**, and its window shows only the stored keys and values, without the student's place, path and answers. What you apply there holds for `ctx.` keys too, which used to go back to those of the test context. State files downloaded before (`-state.json`) are not in this format.
- **Start over takes the course as it is on screen,** saved or not. The answers of the test are erased; what you changed by hand in **Storage** stays.
- **Inspector: every step starts with its Data tab open and the parts of the other tabs closed,** each time it is selected. A question or a field just added comes open.
- **Conditions: the key is a text you can correct,** such as `ctx.completed.0123` to `ctx.completed.4567`, with the course's keys to pick from. The operator and the value stay when the new key is not one the course produces. **Add condition** joins another one with AND, in place of the "group" link beside a comparison; "invert" is gone. **Group** still nests one group in another.
- **Conditions: `true`, `false` and numbers** written for a key the course does not produce are saved as such, not as text.
- **New courses** come with the author "to be provided", in the course's language, instead of an empty one, which is an error.
- **Preview with map: click a step to edit it.** The editor goes to the Map view, with the step selected and the inspector open.
- **From:** the field that ties an AI text to a judgement is now called just "From", as in the course file, in every language.
- **Fixed: a click on a step or an arrow of the map opens the inspector,** when it is closed.
- **Preview: AI texts can be longer.** The default limit goes from 1,200 to 4,000 tokens, which a page of HTML needs. A limit you chose yourself stays (Settings → Preview AI).
- **Form fields:** the help of **Label** says what it is, and how it differs from the **Key**.

## 26.12.30

- **The assistant remembers the course.** As you talk, it keeps a short summary of what matters for later (audience, goals, decisions, preferences) and reads it with every request, in new conversations too. Read, edit or clear it in **Settings → This course → Memory**. It is saved in the `.egrx`, so whoever receives the file can read it, and it never goes into the exported `.egf`.
- **Settings:** "This graph" is now **This course**.
- **Choice, Score and Probability steps:** the inspector shows `state` and one group for each question, with `key`, `instructions` and `criteria`, all closed at first. New questions come with no criteria. Changing a `key` or the name of an option follows it in the arrows and texts that use it; removing one in use shows where it is used and asks first.
- **Changed: a judgement counts whatever its confidence** in the preview, and the "Confidence floor" setting is gone. To ask for a minimum, compare the confidence in an arrow, such as `s1.clarity-confidence ≥ 0.7`. A player with its own floor (`judge.min_confidence`) still applies it.
- **"Test judgement" is gone,** and so is the box that compared a form's instructions with the state. Use the preview: **Calls** shows what was sent and the answer.
- **Form steps:** the fields start closed.
- **Preview:** the first tab of the side panel is now just **Calls**.

## 26.12.29

- **Inspector: rename and remove shared resources.** Every message, template, style, script and asset of the course has a pencil and a bin beside its name. Renaming one changes every reference to it in the course; removing one in use shows where it is used and asks first.
- **The messages of an Advanced HTML step too.** Renaming one follows it in the step's HTML. A message that a template of the course uses keeps its name, since other steps may use that template.
- **One button to close the inspector:** the **«** arrow at its edge. The strip with the title "Inspector" and the × is gone. The arrow is also in the full-screen content editor.
- **Preview and Preview with map:** the second bar shows the id of the step on screen, beside **Node**.
- **EGF view:** a click on the text of a step opens the inspector on it.

## 26.12.28

- **Advanced HTML:** a new type of step (`static-html-advanced`, ids `sha`), with one HTML structure for every language, its own messages to translate and the course's shared styles, scripts, templates, messages and media. Write the HTML in the step or use a template of the course; switching between the two keeps the other side while the course is open. The map, the inspector, the validator, the preview, the exported HTML and the assistant all know it.
- **Changed: shared resources are now only for Advanced HTML.** Text and HTML steps have one content per language again, and prompts no longer take messages of their own. This follows the published schema: a course that used one body for every language in a Text or HTML step, or messages in a prompt, now shows errors and has to be adapted.
- **One second bar in every view,** with icons and tooltips. **Info** and **Resources** open the inspector on the course's information or on its shared resources, and **Node**, in the previews, on the step on screen. The commands of each view are at the right end. Small arrows at the left end open and close the inspector, in place of the button at the far right of the toolbar.
- **Inspector:** the shared resources and the parts of an Advanced HTML step have the names used in the course file and start closed. A step's messages are listed in the order its text uses them.
- **EGF view:** arrows to close and open each part, always visible; buttons to search, expand all, collapse all, suggest and format; a line between the sections and a dotted one between the steps.
- **Preview:** the inspector shows the course's information on the start screen and then follows the student. In **Preview with map**, clicking a step on the map does nothing. The **Start over** button is gone from the bar: use the player's own.
- **Upload a state:** the preview's **State** window can now load a JSON file, next to the button that downloads it. The file goes to the text first; the preview changes when you click **Apply**.
- **Fixed: the preview could go blank** after **Apply changes**.
- **Player:** a form now leaves a blank line between its instructions and the first field, also in the exported HTML.

## 26.12.26

- **Fixed: the map could go blank for a moment, or end up off to one side,** when a course opened on a slow computer. Framing the whole course is now immediate, with no animation.
- **Fixed: the inspector could show a different step from the one in the preview.** In **Preview** and **Preview with map** it now always shows the step on screen, also after you pick another step on the map and come back, or open the sidebar halfway through the course.

## 26.12.23

- **Disclaimer:** a course can carry a notice, in each of its languages, written in the inspector below the description.
- **Start screen:** the player shows the title, description, author, date, version, available languages and the disclaimer, if any, before the course starts.
- **Shared resources:** a course can define styles, scripts, HTML templates, embedded media and messages once and use them in any step. A Text or HTML step can have **one body for every language**, in which only the messages are translated. The inspector edits all of it (the course's **Specs** tab, and the step itself), with a view in each language; the validator points at the step, the field and the reference that is wrong; the player and the exported HTML show it; the assistant can read and write it. Steps pasted into another course bring the resources they use. Courses without resources work exactly as before.
- **Unused resources:** the Problems panel warns of a shared style, script, template, media or message that no step uses, and of a step's own message the step never uses. They do no harm, but still go to every student inside the course.
- **Fixed: saved values follow a step whose id changes.** Renaming, duplicating or pasting steps now updates `{{STORAGE: …}}` in every text the student reads (Text and HTML content, quizzes, forms and their initial values, yes/no questions), in all languages. Before, those texts kept the old id, and a duplicated text went on showing the answer to the original form, with no error. Steps duplicated or pasted with an earlier version are not repaired: check their texts.
- **Notes:** a Notes button opens a panel for your own notes, saved inside the `.egrx`.
- **Preview:** with a step open in the inspector, the inspector follows the step on screen.
- **Recent** lists only `.egrx` courses. `.egf` and `.json` files still open as before.
- **AI assistant:** the text of attached PDF, Word, PowerPoint and Excel files now reaches Codex too.
- **Updates inside the app:** from this version on, the macOS app, the Windows installer version and the Linux AppImage can update themselves. The `.deb` still shows the download notice, and the Microsoft Store updates its own copy.
- **Player:** the base font is now 14pt.
- **Not yet everywhere:** a course that uses shared resources needs a player that knows them. The editor's preview and its **Player (HTML)** export do; check the platform you publish to.

## 26.12.18

- **Action node:** a step that calls a named service with parameters. The inspector edits the service and its parameters, the validator checks what they read and the arrows that leave the action, and the preview offers a test response in place of the service.
- **Peek Frame:** a link marked `{.peekframe size=1}` in markdown (or `<a class="peekframe">` in HTML) opens its page in a window over the course, in three sizes. The content editor has a button for it. An edukors.org page opens in the course's language.
- **Form fields can start with a value**, written as is or taken from `{{STORAGE: key}}`. A returning student sees their saved answer.
- **Saved values in every text the student reads:** `{{STORAGE: key}}` now works in quizzes, forms and choices as well as in content. Typing `{{` offers the keys, and the content editor's View shows each one as a tag.
- **The player's context (`ctx.` keys):** what a platform knows about the student, read in arrows and texts. **Settings → This graph** has a **test context** that the preview hands to the player, and the Problems panel notes the keys it lacks.
- **Settings → This graph** also keeps **AI instructions** for the assistant, saved in the `.egrx`.
- **Arrange the graph** (toolbar, beside Fit). A right click on two or more steps aligns or spaces them out. A step's error badge opens the Problems panel on that step alone.
- **Preview:** a pencil next to **Showing** opens the step on screen in the inspector without leaving the preview. **State** shows, edits and applies the student's state. Saving applies your edits to the running preview, and a yes/no step moves on as soon as an answer is picked.
- **Player:** steps and HTML pages share the same font and link style.
- **Smaller changes:** the content editor's ✦ button is gone (the assistant opens from the toolbar), the content screens use larger text, and the teacher's guides cover all of the above.

## 26.11.5

A new editor, on the same foundation as the other Edukors apps. Versions are now numbered by date (YY.M.D).

- **Same interface as the other Edukors apps:** title bar, toolbar, course tabs, Open/Save/Recent, settings, help, terms, light/dark/system theme, interface size and the update notice now come from Edukors Common, as in the Slides Editor. The toolbar groups File (new, open, recent, save, export, folder), View (map, EGF, preview, preview with map), undo/redo, clipboard, new step, fit and problems; auto-layout stays on ⇧⌘L. "Preferences" is now **Settings**.
- **New course file `.egrx`.** Save writes the course, its map layout and its AI conversations to one `.egrx` file. An `.egf` (or an older `.json`) opens as an import and is never overwritten by Save. The course inside is exactly the `.egf` course: nothing about the format of courses changed.
- **Export** (toolbar) writes **Course (.egf)**, for the player and the gallery, or **Player (HTML)**, next to the `.egrx`, with its name; an existing file is replaced only after you confirm.
- **AI assistant from Edukors Common:** Claude Code or Codex, the AI accounts shared with the other Edukors apps, models and effort, a *Plan* mode that only reads and proposes, skills, and conversations kept with each course. **Node.js is no longer needed.** Antigravity, Kiro, Kimi Code, OpenCode and the editor's own MCP servers are gone.
- **Your 2.20 data comes along** on the first start: settings, AI settings and skills, accepted terms, recent files that still exist, language and theme. Conversations of 2.19–2.20 about a course appear in its history when you open its `.egf`. **The preview's OpenRouter key is not carried over:** paste it once in **Settings → Preview AI**. The 2.20 data folder stays as it was.
- **Updating from 2.20:** this update replaces the app. On Windows, the installer removes 2.20 first (outside the Microsoft Store); on Linux, the `.deb` upgrades the 2.20 package. From now on, the app tells you when a new version is out and links to it; it no longer installs updates by itself. The Microsoft Store keeps updating its copy.
- **Going back:** version 2.20 does not open `.egrx` files. To take a course back to it, export it as `.egf`.
- **Smaller changes:** the map language is set only in the inspector's text language bar; the preview's calls panel opens with its own button and starts closed; the preview's OpenRouter key is kept encrypted by the system and never reaches the page; the page runs under a strict content security policy, with the player and previews in their own sandboxed frames.

## 2.20.0

- **AI assistant, same look as the Slides editor:** accounts, service setup, model and effort, usage, the conversation list and the panel header now come from the shared EDUKORS interface (`@edukors/ai-ui` 0.1.4, on `@edukors/ai-cli` 0.2.2), in Portuguese, English and Spanish. "AI agent" is now "AI assistant" and "Preferences" is now "Settings".
- **Installing Claude Code or Codex:** when a service is missing, the settings show its official guide and the install command for your system, to copy; the editor never runs it.
- **Conversations follow the document:** a new conversation belongs to the course open when it starts, and the list shows that course's conversations. Earlier conversations open for reading; start a new one to work on the current course. A request in progress stays on its course even if you switch tabs.
- **Accounts refresh** when you come back to the editor, so an account added or removed in another EDUKORS app shows up.
- **Recent files:** a recent file that was moved or deleted shows "File not found", with the choice to remove it from the list.
- **Node.js 22.12 or later** is now required for the AI assistant (the shared library's minimum).

## 2.19.0

- **AI accounts:** the agent now runs on an AI account you add in **Preferences → AI agent → AI accounts** (Claude Code or Codex), with its own sign-in, separate from the one you may use in a terminal. Accounts are shared with the other EDUKORS apps on this computer. When the browser does not open for the sign-in, the editor shows the address and, for Claude, a field for the code shown after you authorize.
- **Same agent everywhere:** the providers, accounts and sessions are handled by the shared EDUKORS AI library (`@edukors/ai-cli`), which the Slides editor will use too.
- **Advanced:** instructions, MCP servers and skills now sit under **Advanced**, below the accounts. Every MCP server works with both providers, and each call to one waits for your approval as edits do. Codex now reads the editor's skills too.
- **Attached files:** text files attached to a message are sent with it, since the agent no longer reads files on its own.
- **Conversations** are saved by the editor and reopened as they were on screen, on the account they ran on.
- **Removed:** Antigravity, Kiro, Kimi Code and OpenCode, until they are available in the shared library; the agent's shell and file tools; reading conversations from the providers' own history.

## 2.18.0

- **Preview with map:** a fourth view (⇧⌘P, also in **View**) runs the same preview with the course map beside it, as students see it on the platform. The map marks the steps already taken and the path walked, and follows the current step; the arrows between the two halves give either one the whole width. Switching between **Preview** and **Preview with map** keeps the student where they are.
- **Kiro (AWS):** the Kiro option in **Preferences → AI agent → Provider** now reads "Kiro (AWS)".
- **edukors.org in the toolbar:** the Edukors logo at the left of the toolbar opens edukors.org in the browser.

## 2.17.0

- **Kiro and Kimi Code as the AI agent:** the agent panel can now run on [Kiro](https://kiro.dev/docs/cli/installation/) (`kiro-cli`, signed in with `kiro-cli login`) and on [Kimi Code](https://moonshotai.github.io/kimi-code/en/guides/getting-started.html) (`kimi`, signed in with `kimi login`, or with the providers set up in it). Both are your own install, like the other agents, and work with the editor's skills and your MCP servers. Kimi Code can run read-only commands, each one put to you first; Kiro works through the editor's tools only. The older Python `kimi-cli` is not supported.
- **Agent order:** **Preferences → AI agent → Provider** now lists Claude Code (the default), Codex, Antigravity, Kiro, Kimi Code and OpenCode.

## 2.16.0

- **Claude Code is now your own install**, like the other AI agents: the editor uses the Claude Code installed on your computer instead of carrying its own copy, so the installers are hundreds of megabytes smaller and Claude Code keeps itself up to date. If it is missing, the agent panel shows **See how to install**; if it is too old, the panel asks you to update it (`claude update`).
- **Skills on Codex:** the skills added in **Preferences → AI agent** now work with Codex too, as with the other agents. Codex's own built-in skills and the ones in your personal Codex setup stay out of the editor.
- **Any language for a course:** in **Languages**, **Other language…** adds any ISO 639-1 code, with an optional region (such as `ko` or `pt-BR`), beyond the ones offered. Renaming a language's code is no longer offered there.
- **A prompt written once:** a dynamic page's prompt can be written in a single language and left blank in the others; a blank one runs the prompt written in another language, and the validator no longer reports it as empty text.

## 2.15.0

- **Claude Code is the default AI agent again** on a new install, since it comes inside the editor; existing installs keep the agent they chose.
- **Claude Code sign-in:** on a computer where Claude Code was never logged in, the agent panel now shows the sign-in card (with **Open Terminal**) instead of opening a conversation that fails with "Not logged in · Please run /login".

## 2.14.1

- **Windows:** the AI agent no longer stops as it starts ("The agent process stopped while starting", with `EISDIR: illegal operation on a directory, lstat 'C:'`).

## 2.14.0

- **OpenCode as the AI agent:** the agent panel can now run on [OpenCode](https://opencode.ai), with any provider connected to it (`opencode auth login`): OpenCode Zen or Go, a ChatGPT or Copilot plan, or an API key. It is the first option in **Preferences → AI agent → Provider** and the default on a new install; existing installs keep the agent they had. OpenCode Zen's free models only answer OpenCode's own agent, so they are not offered.
- **Linux version:** the editor now runs on Linux (x64), as a `.deb` for Debian, Ubuntu, Mint and their relatives, and as an AppImage for other distributions. It updates itself like the Mac and Windows versions; the OpenRouter key goes in the desktop's keyring, and with the `.deb`, double-clicking an `.egf` opens it in the editor.

## 2.13.1

- **Signed Mac app:** the app is now signed and notarized by Apple. Downloaded from the browser, it opens without the security warning and without a trip to System Settings → Privacy & Security. On updating to this version, macOS may ask one last time for your password to let the editor read its saved key; choose **Always Allow**.

## 2.13.0

- **Full-screen preview:** a new button in the Preview tab shows the course as the student sees it, with no editor around it. Press Esc or the button in the corner to return.
- **Inspector in tabs:** the course, node and edge inspectors are now split into three tabs (**Data**, **Specs** and **Extras**), so each section is shorter and easier to find.
- The AI temperature setting was removed from Preferences.

## 2.12.0

- The editor now updates itself: upon opening, it checks for new versions (once a day) and asks before installing. You can also check via the menu, under **Check for updates…**, and disable automatic checking in Preferences.
