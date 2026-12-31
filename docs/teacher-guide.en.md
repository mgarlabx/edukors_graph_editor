# Teacher's guide — Edukors Graph Editor

This guide shows how to build a course in Edukors Graph Editor, from the first step to a file ready to publish. You don't need to write JSON: everything is done on the map and in the inspector.

## 1. The idea in one sentence

A course is a **graph**. Each **node** is a step the student sees or does (a text, a quiz, a form) or an assessment the AI makes behind the scenes. Each **arrow** (edge) says which step comes next, and it can carry a **condition**: "if they scored 70% or more, go here; otherwise, go there".

## 2. Install and open

**On a Mac** (Apple Silicon or Intel, macOS 11 or later):

1. Download [`Edukors-Graph-Editor-mac.dmg`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-mac.dmg), open it and drag the app into the **Applications** folder.
2. Open the app. The first time, macOS asks whether you want to open an app downloaded from the Internet: click **Open**.

**On Windows** (10 or 11, 64-bit):

1. Open the editor's page in the Microsoft Store, [Edukors Graph Editor](https://apps.microsoft.com/detail/9N0N0P3GVRCK), and click **Get** (if the Microsoft Store app opens, click **Get** there too). No warning, no administrator password.
2. The editor stays in the Start menu. New versions come through the Microsoft Store, like those of any other app installed from it.

Without the Microsoft Store (some school computers have it turned off), use the installer instead:

1. Download [`Edukors-Graph-Editor-windows.exe`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-windows.exe). If the browser says the file isn't commonly downloaded, open the **…** menu next to it and choose **Keep** (in Edge, also **Show more → Keep anyway**).
2. Open the downloaded file. This installer has no digital signature, so Windows shows **Windows protected your PC**. Click **More info** and then **Run anyway**.
3. The installer doesn't ask for an administrator password; then the editor opens, and it stays in the Start menu.

If Windows says it **blocked** the installer, with no *Run anyway* button, the computer has **Smart App Control** turned on, or a school policy that only allows signed programs. Install from the Microsoft Store, or talk to whoever looks after the computer.

**On Linux** (64-bit, x64):

- On **Ubuntu, Debian, Mint** and their relatives, download [`Edukors-Graph-Editor-linux.deb`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.deb) and double-click it (or run `sudo apt install ./Edukors-Graph-Editor-linux.deb` in the folder it is in). The installation asks for your password; then the editor is in the applications menu.
- On **other distributions**, download [`Edukors-Graph-Editor-linux.AppImage`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.AppImage), mark it as executable (right-click → **Properties → Permissions → Allow executing file as program**, or `chmod +x` in a terminal) and open it. It runs without installing, from wherever it is.

**New versions.** When a new version comes out, the editor shows a notice, "Version … is available.", with a **Download** button: it opens the download page, and you install the new version the same way you installed the first one. The editor does not update itself. With the Microsoft Store, the Store itself does the updating.

**On every system**, the first time, the editor shows the **Terms of use** (the MIT license, explained): you must click **Accept** to go on (**Decline and quit** closes the editor). They stay available under **Help → Terms of use**. The editor's version shows in the bar at the bottom of the window and at the top of **Help**. From there you can create a **New** course or **Open** a file. To see how a course is put together, download the [sample courses](https://github.com/mgarlabx/edukors_graph/blob/main/samples/samples.README.md) (*Cats of the World*, eight `.egf` files, each one explained) and open them in the editor; they also run, with a short video each, at [edukors.org/graph](https://edukors.org/graph/).

### Course files: `.egrx` and `.egf`

- The editor saves the course in an **`.egrx`** file: a package with the course, the map's arrangement and the conversations with the AI assistant about it. It is the working file.
- An **`.egf`** course (or an older `.json`) also opens in the editor, with **Open**, **Recent** or a double click. It opens as a course **not saved yet**: when you save, the editor asks for a name and a folder for the `.egrx`. **Save** never changes the original `.egf` file.
- The `.egf` is still the file you publish (section 12): to make one, use **Export**.
- Once installed, an `.egrx` or an `.egf` opens in the editor with a double click.

### Coming from version 2.20

The first time this version opens, it brings over from 2.20, just once, what was already there: the editor's settings, the AI assistant's settings and skills, the terms already accepted, the **Recent** files that still exist, the language and the theme. The OpenRouter key does not come along: paste it again in **Settings → Preview AI** (section 9). The 2.20 data stays where it was.

When you open an `.egf`, the conversations 2.20 kept about that file go into the assistant's history for that course.

Version 2.20 cannot open `.egrx` files. To take a course back to it, use **Export → Course (.egf)**.

## 3. The screen

| Part | What it does |
| --- | --- |
| **Top bar** | From left to right: the logo (opens edukors.org); **File** (New, Open, Recent, Save, Export, Show in folder); the **Map / EGF / Preview / Preview with map** views; Undo and Redo; Cut, Copy, Paste, Duplicate and Delete; **Insert node**, **Fit the graph** and **Problems**; **Settings** and **Help**. At the far right, the **AI assistant** button. |
| **Course tabs** (just below) | One open course per tab; ＋ creates a new course. |
| **Second bar** (above the work area) | The same in every view, with icons only; rest the mouse on one to read its name. The **»** and **«** arrows, at the left end, open and close the inspector. **Info** shows the course's information in it, and **Resources**, the shared resources. In the Preview, **Node** shows the step on screen. The icon of what the inspector is showing has a filled background. The commands of the view are on the right. |
| **Map** (center) | The steps and the arrows. Drag the steps to arrange them, or drag a section's title to move the whole section; ⇧⌘L arranges everything automatically. |
| **Inspector** (sidebar, on the left) | The content of whatever is selected. The title, the type and the id stay fixed at the top; below, three tabs: **Data** (the identification), **Specs** (what belongs to its type: the content, the questions, the judgement…) and **Extras**. It starts closed; clicking a step or an arrow on the map opens it, and the **»** and **«** arrows of the second bar open and close it. Its edge can be dragged to change its width. With nothing selected, it shows the course's information. |
| **AI assistant** (on the right) | The assistant's panel (section 12). It opens and closes with its own button, independently of the inspector: both can be open together. |

With no course open, the bar shows only New, Open, Recent, Settings and Help.

### Settings and Help

**Settings** (⚙, or ⌘,) has four parts:

- **Interface**: the **Interface language** (the editor's texts; the course's language does not change), the **Theme** (System, Light or Dark) and the **Font size**, from 80% to 200% (also with ⇧⌘+ and ⇧⌘−). In Chinese and Hindi, the editor's own texts and this guide show in English.
- **AI assistant**: the assistant's accounts and options (section 12).
- **Preview AI**: the OpenRouter key and the Preview's models (section 9).
- **This course**, with a course open: the assistant's **Memory** (section 11), this course's **AI Instructions**, which the assistant reads along with your preferences, and the **Test context** (section 9). They are kept in the `.egrx` file and never go into the exported `.egf`.

**Help** has three tabs: **Quick guide**, **Full guide** (this guide) and **Terms of use**.

### Several courses at once

Every course you open or create gets a **course tab**, just below the top bar. Click a tab to switch courses: each one keeps its own undo, selection, map position and Preview. The tab shows when there are unsaved changes; the ✕ closes the tab and, if there is something to save, the editor asks first. Opening a file that is already open just shows its tab.

If the editor closes suddenly with unsaved changes, the next time it opens it offers to **Recover** or **Discard** those courses. A recovered course opens as "… (recovered)", not saved yet; the original file is not touched.

To **bring steps from one course to another**: select the steps on the map, press ⌘C, switch tabs, click the map and press ⌘V. The steps arrive with new ids, near the center of the screen and in the same arrangement; the arrows between them come along. References from one to another now point to the copies: a copied *Score (AI)* together with its form assesses the copied form. The texts arrive in the destination course's languages; if its main language is missing, the original text goes into that language, for you to translate right there.

You can also paste onto the map a step copied from the **EGF** tab (the whole step object, from `{` to `}`).

### The EGF view

The **EGF** view shows the course file as text. The small arrows next to the line numbers close and open each part; a line separates the sections of the file, and a dotted line separates the steps. On the second bar:

- **Search the file**, with the previous and next buttons in the search box itself.
- **Expand all** and **Collapse all**. Collapse all leaves only the sections in sight.
- **Suggest what to write here** shows what fits where the cursor is.
- **Format** tidies the spaces and line breaks.

Click the text of a step to open the inspector on it.

## 4. The step types

**What the student sees**

| Type | What for |
| --- | --- |
| Text | A lesson written in markdown (headings, lists, bold, images, formulas). |
| HTML | A ready-made interactive page (simulations, charts). |
| Advanced HTML | A page with a single structure for every language, messages translated separately and the course's shared resources (section 5). |
| AI text | The AI writes the text on the spot, for that student (for example, a review of what they got wrong). |
| AI HTML | The AI builds a page for that student. |
| Quiz | Multiple-choice questions, each with one correct option. |
| Form | Fields for the student to fill in; with instructions and a long text field it becomes a **writing task**. |
| Yes/no | A yes-or-no question, which usually opens a longer or a shorter path. |

**What the AI decides, without the student stopping** (shown as diamonds)

| Type | What for |
| --- | --- |
| Choice (AI) | The AI picks one option from a list you wrote (for example: "review", "normal", "advanced"). |
| Score (AI) | The AI places the student's work on a scale of levels you wrote; with points, it becomes a grade from 0 to 100. |
| Probability (AI) | The AI answers a yes-or-no question with the probability of yes. |

**What the course asks the platform to do** (the **Execution** group in **Insert node**)

| Type | What for |
| ---- | -------- |
| Action | Asks the platform to run a service, such as posting the student's text to the class forum. The service's response is saved and decides the path. |

## 5. Building a course, step by step

1. **New course.** Click **New** on the top bar (or the ＋ next to the course tabs). With nothing selected, fill in the title, the author and, if you like, the description and a disclaimer (a notice the student reads before starting) in the inspector. The author comes as "to be provided": replace it with the right name.
2. **Add steps.** Click **Insert node** on the top bar and choose *Text*: the new step appears below the selected one and comes already selected. Write the title in the inspector. The content shows there read-only: click ✎ (or the text itself) to open it in the content editor.
3. **Connect the steps.** Drag from the circle at the bottom of a step to another one. That creates an arrow.
4. **Mark the start.** The course's first step has the ▶ badge. To change it, tick "This is the course's start node" on the step you want.
5. **Save** with ⌘S (or **Save**). The first time, the editor asks for the name and the folder; it writes a single file, `my-course.egrx`, with the course, the map's arrangement and the conversations with the assistant. **Save as** (⇧⌘S) writes a copy under another name. Moving a step on the map is also a change: the course tab shows there is something to save until you save it.

### The content editor

The content of a *Text* (markdown) or *HTML* step, and the prompt of an *AI text* or *AI HTML* step, are not edited in the inspector: there they are shown read-only, and the ✎ next to the field's name (or a click on the text) opens the editor, which fills the work area, between the inspector and the AI assistant.

- **Raw** shows the text as it is written; **View**, as the student sees it.
- The bar has the main commands: heading, bold, italic, bulleted list, numbered list, link and image (in HTML, paragraph too). They act on the selected passage; ⌘B, ⌘I and ⌘K apply bold, italic and link.
- A prompt is written in markdown, with the same bar. In it, and in any step's content, the **Insert {{STORAGE: …}}** list puts a saved value into the text; typing `{{` opens the list of keys right at the cursor (section 6).
- In **View**, each `{{STORAGE: …}}` shows as a tag with the key's name (green for the context's keys), where the student will see the value.
- The icon at the right end of the bar turns the wrapping of long lines on and off.
- In a course with several languages, the selector at the top switches the text's language.
- The **AI assistant** button, at the far right of the top bar, opens and closes the assistant beside the text. It knows which text you have open and in which language: ask it to "make this shorter", "add an example here", "translate this into Spanish", and what it writes appears in the box (⌘Z undoes).
- What you type goes into the course right away: **Done** (or Esc) closes the editor without losing anything, and ⌘Z undoes.

### A link that opens in a window over the course (Peek Frame)

An ordinary link opens in another tab. With the `peekframe` mark, the page opens in a window over the course, and the student is back at the step on closing it (with ✕ or Esc).

In the content editor, select the link's text, click the window icon beside the link icon, choose the size and write the address in place of `url`. The editor writes the mark for you:

- In markdown: `[Wikipedia](https://www.wikipedia.org){.peekframe size=1}`
- In HTML: `<a class="peekframe" data-size="1" href="https://www.wikipedia.org">Wikipedia</a>` (it also works inside a markdown text)

| Size | Window |
| --- | --- |
| `1` | Small (50% of the width and height) |
| `2` | Medium (70%), the one used when no size is given |
| `3` | Large (90% of the width, 85% of the height) |

On narrow screens, such as a phone's, the window takes almost the whole width in all three sizes. The address must start with `https://`. Some sites do not allow being opened inside another page and show as blocked: try the link in the preview and, if that happens, use an ordinary link.

### Advanced HTML: one structure for every language

In a course with several languages, an elaborate *HTML* step would need a whole copy per language. In an *Advanced HTML* step the structure is written once, and only the **messages** are translated. Only this type of step uses the course's shared resources.

- In the inspector, the groups have the names used in the course file (`html` or `template`, `styles`, `scripts`, `messages`) and start closed.
- Choose **html** to write the page in the step itself, or **template** to use a template of the course: it is one or the other. When you switch, what was on the other side is kept while the course is open, and comes back if you switch back.
- `{{MSG: name}}` shows the message of that name in the student's language. Create the messages in `messages`, in the step itself, and translate them by switching the language of the texts at the top of the inspector. They are listed in the order the text uses them. Without a translation, the source language's text is shown.
- What several steps use belongs to the course: click **Resources**, on the second bar. There are `messages` (shared messages), `templates` (pieces of HTML, `{{TEMPLATE: name}}`), `styles`, `scripts` and `assets` (embedded media, `<img src="{{ASSET: name}}">`).
- To highlight part of a message, use `{{RICH: name}}` and mark the part: `Count to [[focus]]three[[/focus]].` The template `focus` says how it looks: `<strong>{{SLOT}}</strong>`.
- Beside the name of each message, template, style, script or media file, the pencil renames it and the bin removes it. Renaming in **Resources** also changes every reference in the course. In the step, it changes those in its own `html`; when a template of the course uses the message, its name cannot change there. When you remove something in use, the editor shows where and asks you to confirm.
- In the content editor, **View** shows the result in the chosen language; the text is one and the same. A wrong name appears in the **Problems** panel, with the step and the field.

Embedded media makes the course file larger: prefer small images. Before publishing, check that your platform already accepts *Advanced HTML* steps; the Preview and the exported **Player (HTML)** do.

## 6. Different paths for different students

When a step has more than one arrow leaving it, the student follows **the first one whose condition holds**. The arrows are numbered in that order.

1. Click an arrow and open the **Specs** tab to see the **condition editor**.
2. Choose the **key** (what the student produced, such as `q1.percent`, the percentage of correct answers on quiz `q1`), the **operator** (≥, <, =…) and the **value**. The editor shows each key's scale (0–100, 0–1, yes/no…). The key is a text: correct it right there, or click it to pick another from the list.
3. For one more condition, click **Add condition**. Join them with **AND** (all hold) or **OR** (at least one holds).
4. Whenever there are conditions, leave **one arrow without a condition last**: it is the "otherwise". A new arrow created after it goes in before it, with a condition for you to adjust.
5. To change the order, use ↑ ↓ in the "Edges leaving this node" list.

**Things the editor reminds you about:**

- After an AI step (diamond), there must always be an arrow without a condition: if the AI cannot judge, the student leaves through it.
- The grade of a *Score (AI)* step goes from 0 to the number of levels minus one (for example, from 0 to 2) and is not a whole number. To compare with a grade from 0 to 100, give the levels **points** and use `s1.percent`.
- Avoid "equal to" on numbers the AI produces; use ≥ or <.

### Showing a saved value

`{{STORAGE: key}}` shows the student something they already did: "You chose **{{STORAGE: f1.cat}}**", "You got {{STORAGE: q1.percent}}% of the quiz right". It works in every text the student reads (the content of a *Text* or *HTML* step, a quiz's question, feedback and options, a form's instructions and labels, the question of a *Yes/no*), in an AI step's prompt and in an assessment's state. In all these fields, typing `{{` opens the list of keys.

- The key must come from an **earlier** step. A step's answers are saved only when the student moves on, so the editor warns when a text shows a key of its own step (a quiz's feedback, for example, would show up empty).
- Titles, the course's description and disclaimer, section titles and the *Yes* and *No* labels show as they are written: there the tag is not replaced, and the editor warns.
- Inside code (`` `like this` `` or in a ``` block), the tag also shows as it is. Use this when you want to show the tag itself, in a course about the editor, for example.

### A field that starts filled in

A form field can start filled in, in the inspector's **Initial value**: a fixed text or a saved value, such as `{{STORAGE: ctx.name}}` or `{{STORAGE: f1.goal}}` (type `{{` to pick one). The student confirms or corrects it; what is saved is what the field holds when they move on, and *Required* and the word limits apply to that.

- On a field with options, the initial value is the *value* of an option; on a multiple-choice checkbox field, several values separated by commas. If the saved value is none of the options, the field starts empty.
- The key must come from an **earlier** step, never from the form itself: a student coming back to the form sees the answer they already gave, not the initial value.

### The context: what the player already knows about the student

The platform that opens the course may hand it a **context**: the student's name, their city, the level they reached in an earlier course. Each piece becomes a key starting with `ctx.`, such as `ctx.name` or `ctx.prev.level`, and the platform chooses these names. No step of the course produces these keys, but they can be used:

- **on an arrow**, to change the path: `ctx.prev.level ≥ 2` takes those who did the earlier course to a more advanced part;
- **in a text**, with `{{STORAGE: ctx.name}}`.

Not every platform hands over a context, and an anonymous session has none. Without the key, the text is left empty and the condition does not hold. So a step whose arrow tests a `ctx.` key needs **an arrow without a condition** (the editor reports an error without it), and the text should make sense even without the value. To try it out, use the **Test context** (section 9).

### An action: asking the platform to do something

An **Action** asks the platform to run a service when the student reaches it, without the student clicking anything. In the inspector, on the specs tab:

- **Service** is the name the platform knows the service by, such as `discussion.post`. The platform decides how it runs, where it goes and who may use it; the course file keeps no addresses or passwords.
- **Parameters** are name and value pairs. A value is a fixed text (`reflection-01`) or uses saved values, such as `{{STORAGE: f1.text}}` or `{{STORAGE: ctx.discussion.target}}` (type `{{` to pick one). The student's text is sent as they wrote it. Names must all differ; while a name is empty or repeated, the inspector says so and does not save.

The service's response is saved under the action's id: a response `{"success": true, "id": 12345}` becomes `a1.success` and `a1.id`, and a field inside another becomes `a1.moderation.status`. The service defines those fields. The arrows leaving the action read these keys; test the most specific case first (moderation before success, for example). Every action needs **one arrow with no condition, last**, because the service may answer nothing; without it the editor reports an error.

To publish something in the student's name, put a **Yes/no** before the action that shows the exact text, where it will appear and who will read it, with no answer preselected, and let only "yes" lead to the action. If a value a parameter uses is missing, the platform does not call the service and the student goes on by the arrow with no condition.

## 7. A writing task assessed by the AI

The pattern is **Form → Score (AI) → AI text**:

1. **Form** with *instructions* (the prompt: what to write, how many words, what will be assessed) and a *Long text* field, with a minimum and a maximum number of words.
2. **Score (AI)**. In the **state**, write the task and insert the student's text with `{{STORAGE: f1.text}}` (type `{{` and choose the key from the list). In each **question**, say what to assess and what to ignore ("Assess the evidence. Do not assess spelling."), and describe the levels from weakest to strongest.
3. **AI text** with **From** pointing to the Score. The prompt only says *how* to write the comment (tone, length, what to praise); the grade is already decided.
4. Arrows: Score → comment with the condition `s1.percent ≥ 0` (meaning "there was a judgement"), and Score → next step without a condition.

In every step, the **Data** tab starts open and the parts of the other tabs start closed; click the name to open one. In the Score, the Choice and the Probability, each question has `key` (the name of the answer), `instructions` (what the AI answers) and `criteria` (the options, the levels, or what counts as yes and as no). When you change a `key` or the name of an option, the arrows and the texts that use it follow.

An assessment counts whatever its confidence. To ask for a minimum, use the confidence in the arrow's condition, for example `s1.clarity-confidence ≥ 0.7`; whoever falls below leaves by the arrow without a condition.

## 8. Finding and fixing problems

The **Problems** button on the top bar (or ⇧⌘M) opens and closes the problems panel, below the map, with the course's errors and warnings; click an item to go to the step or the arrow. Steps with a problem also get a red or orange badge on the map.

- **Errors** keep the course from working (an arrow to a step that doesn't exist, a quiz without a correct answer).
- **Warnings** are advice (a very short text, a missing translation, a shared resource no step uses). The course works, but they are worth reading.
- **ℹ notes** appear only under **All**, with the *test context* tag: the course reads a `ctx.` key your test context does not have. It is no problem of the course; it only tells you the preview will treat the student as someone without that information.
- Notes tagged *test response* do the same for actions: the course reads a key, such as `a1.moderation.status`, that the action's test response does not have.

The editor applies the same rules the player uses to check a course before importing it.

## 9. Testing as the student (Preview)

In the **Preview** view you take the course as the student would, with the real AI.

1. In **Settings → Preview AI**, paste your **OpenRouter key** and click **Store key**. It is kept encrypted by the system itself and is never shown to the editor's page; **Delete** removes it. The same section holds the **Generation** and **Judgement** models, with the same values as the player.
2. The AI texts are generated on the spot; the AI's grades and choices are made as on the server, with the same model and the same limits.
3. On the second bar, **Node** opens the step on screen in the inspector, without leaving the preview; the id of the step is shown beside it. While the inspector is open, it follows the student from step to step, also when they review an earlier one. **Info** and **Resources** show the course in place of the step, until you click **Node**. On the start screen, the inspector shows the course's information. To start over, use the player's own button: the course starts again as it is on screen, saved or not, without the answers of the test and with what you changed by hand in **Storage**.
4. The button at the right end of the preview's bar opens and closes the **Calls, state, path and console** panel (it starts closed):
   - **Calls**: every call to the AI, with model, tokens, cost and time. Click one to see what was sent and the answer.
   - **State**: everything the student has produced so far. The **Storage** window (on the top bar) shows only the stored keys and their values, `ctx.` ones included. You can edit them, download them as JSON and upload a file: check the text and click **Apply** for the preview to go on, on the same step.
   - **Path**: each step, the arrow taken and the condition that decided it; the path also shows in green on the map. Use **Back to node** to test another branch without redoing everything.
   - **Console**: what the course writes to the browser's console and the errors it leaves unhandled, including those of an HTML page, each line with the time and the step it came from. Use it to understand why a simulation doesn't work.
5. If you edit the course with the preview open, click **Apply changes** to reload while keeping the student where they are. Saving the file does the same.
6. The links in a step open in your computer's browser, and the preview stays where it was. A `peekframe` link opens in the window over the course; there, a site that depends on cookies or a sign-in may not work as it does in the player.
7. The **Preview with map** view (⇧⌘P) is the same preview with the course map beside it, as the student sees it on the platform: the map marks the steps already done and the path taken, and follows the current step. The arrows on the line between the two halves widen one of them. Clicking a step on that map opens the **Map** view with the step selected and the inspector open; you can also drag and zoom. Switching between the two views does not restart the student.

**The test context.** In **Settings → This course → Test context**, write what a platform would know about the student, as a JSON object: `{"name": "Ana", "prev": {"level": 2}}`. The preview hands it to the course as the player would, and the keys show up as `ctx.name` and `ctx.prev.level` (letters become lowercase; `_` and spaces become `-`). Whatever cannot become a key (an empty value, a list with numbers) is listed below the field, with the reason. The test context's keys also appear in the condition editor's list and in the `{{` list. Leave the field empty to test as an anonymous student; after changing it, save the file (or click **Apply changes**) and the preview uses it.

**The test response.** The editor never calls an action's service. In the action's inspector, under **Test response**, write what the service would answer, as a JSON object: `{"success": true, "id": 12345}`. Below the field you see the keys the response gives the course and what was left out. When the student reaches the action in the preview, a window opens with the service, the parameters already filled in and a notice that no service was called, and with that response, which you can change for that run only (swap success for an error to see the other path). Click **Continue**: the call shows in **Calls**, the keys in **State** and the arrow taken in **Path**; **Back to node** lets you try another response. With no test response, the window offers `{}` and the student leaves by the arrow with no condition. The test response is kept in the `.egrx`, never in the `.egf` or in an export.

Without a key, the preview runs in a reduced mode: the AI texts show "try again" and the AI's assessments become a panel where you pick the result yourself.

## 10. Several languages

- **Course languages…** (in the course's inspector): add languages (`pt`, `en`, `es`, `pt-BR`…). The source language is always the first one.
- The inspector shows and edits all the texts in a single language, chosen in the **Language of the texts** bar, just below the step's title. It is also the language of the titles on the map: changing one changes the other. An orange dot marks the language in which some text of the step is still empty, and each field shows, next to its name, the tag of the language it is showing.
- In the Preview, the student's language is chosen in the player itself.

## 11. Publishing

Use **Export**, on the top bar. The export screen offers two formats:

- **Course (.egf)**: the course as it is, for the player, the Moodle plugin and the gallery.
- **Player (HTML)**: one HTML file that runs the course on its own, with no server (the AI's assessments become the manual panel).

The file is written next to the `.egrx`, with the same name (for example, `my-course.egf`). A course that has no file yet is saved first. If a file with that name already exists, the editor tells you, and it is replaced only after **Replace**. Exporting never changes the `.egrx`.

- To publish on Edukors, export the **Course (.egf)**, upload the file `my-course.egf` to your Google Drive and register it in the "Gallery" section.
- If you prefer, upload the file to the provider of your choice.

## 12. The AI assistant

The **AI assistant** button, at the far right of the top bar, opens the assistant's panel at the right end of the window, beside the map; click it again (or the panel's ✕) to close it. The assistant works on the conversation's course: it reads the steps, writes, connects arrows, translates, validates, fixes and arranges the map. With the content editor open, the same button opens the assistant beside the text, to work on that text (section 5).

**Before you start.** The assistant answers with an account of yours in **Claude Code** (Anthropic) or **Codex** (OpenAI), programs you install on your computer. In **Settings → AI assistant**:

1. Under **Accounts**, click ＋ (**Add account**), choose the **AI service** (each one shows whether its program is installed), give it an **Account name** and click **Add and sign in**. Signing in happens on the service's page, in the browser. If the program is not installed, the screen shows the **Official guide** and the install command for your system (**Copy command**); once it is installed, click **Check again**. The editor installs nothing by itself.
2. Tick, on the left of the account, the one the editor will use. Accounts apply to every EDUKORS app on the computer; changing the account starts a new conversation.

Below the accounts, these apply to this editor only:

- **Instructions**: a text the assistant reads in every new conversation. Use it for what always applies: the audience ("my students are in 9th grade"), the tone ("informal, short sentences"), building habits ("end each section with a 3-question quiz").
- **MCP servers**: connect the assistant to other services. The ＋ asks for the server's **Name** and **Address (URL)**. Servers that ask you to log in on the web don't work here.
- **Skills**: packages of instructions (a folder with a `SKILL.md` file) that teach the assistant to do a task in a certain way. The ＋ adds a skill from a ZIP file; the trash icon deletes it.

**How to ask.** Write in the field at the bottom and send. Examples:

- "Review the course and fix the validation errors."
- "Create a 3-question quiz about the selected step."
- "Build a writing task assessed by the AI after sm3, with feedback."
- "Translate the missing texts into Spanish."
- "Create a short course on fractions for 6th grade." (it creates the course in a new tab)

Every request carries the state of the course on screen, unsaved changes included, and whatever is selected on the map. That is why "this step" means the selected step.

**The field's ＋** offers: **Add files** (attach files to the request), **Skills** and **MCP servers** (to ask it to use one of them for this request) and **Search the web** (on or off).

**The three modes** (on the mode button, next to the model):

| Mode | What happens |
| --- | --- |
| **Review before applying** | The default. Each change to the course waits in a card, with **Details**; click **Approve** or **Decline**. |
| **Apply changes** | The assistant changes the course at once. |
| **Plan** | The assistant reads the course and proposes a plan, without changing anything. To carry out the plan, choose another mode and ask. |

In any mode, **each change the assistant makes is one undo step**: ⌘Z undoes the last one. When it wants to use one of your MCP servers, it asks first: **Allow**, **Always allow** (in this conversation) or **Decline**. The assistant does not save the course file: save it yourself, with ⌘S, when you are happy.

**The assistant's questions.** When the request could go more than one way (the school year, the length, the languages), the assistant asks in a card with options; pick one or write another answer.

**Model and effort.** On the model button, next to send, you choose among the models the service offers and, when the model allows it, the **effort**: more effort, more careful and slower answers. The choice is kept for each account.

**Account usage.** Below the field, a bar shows how much of your account's usage window (**Session limit**) has been used and when it resets. It is your account's usage in the service, not the editor's.

**Conversations.** Conversations belong to the course: they are kept inside the `.egrx` when you save (so a new conversation also counts as an unsaved change). At the top of the panel, **Conversations** opens the course's history, by day, with search; click one to carry on. **New conversation** starts another one; the trash icon deletes a conversation.

**The course's memory.** As you talk, the assistant keeps by itself a short summary of what matters for later: the audience, the goals, the decisions, your preferences. It reads this summary with every request, in new conversations too, and the conversation shows "Memory updated" when it changes. You can also ask: "remember this", "forget that". To read, correct or clear it, open **Settings → This course → Memory**. It is kept in the `.egrx` file: save the course so as not to lose it, and remember that whoever receives the file can read it. It does not go into the exported `.egf`.

**Stopping.** While the assistant works, the send button turns into **Stop**. Changes already made stay and can be undone.

## 13. Shortcuts

On Windows and Linux, ⌘ and ⌃ stand for Ctrl, ⌥ for Alt and ⇧ for Shift.

| Shortcut | Action |
| --- | --- |
| ⌘S / ⇧⌘S | Save / save as |
| ⌘W | Close the course tab |
| ⌃⇥ / ⌃⇧⇥ | Next course tab / previous |
| ⌘Z / ⇧⌘Z | Undo / redo |
| ⌫ | Delete whatever is selected on the map |
| ⌘D | Duplicate the selected steps |
| ⌘X / ⌘C / ⌘V | Cut, copy and paste steps (from one course tab to another too) |
| ⌘A | Select all steps |
| ⌘0 | Fit the graph |
| ⇧⌘L | Arrange the graph |
| ⇧⌘M | Open / close the problems panel |
| ⌘M / ⌘E / ⌘P | Map / EGF / Preview view |
| ⇧⌘P | Preview with map view |
| ⌘, | Settings |
| ⇧⌘+ / ⇧⌘− | Increase / decrease the font size |
| ⌘B / ⌘I / ⌘K | Bold / italic / link, in the content editor |
| Esc | Clear the selection |
