/**
 * The course as JSON, in Monaco, kept in step with the canvas both ways
 * (plan 5.2 / phase 2). Typing that leaves valid JSON goes into the store as
 * one undo step a moment after the last key; typing that does not is held in
 * the editor, with the parse error shown, until it does. The embedded schema
 * gives completion and inline errors.
 *
 * Typing still waiting for that moment goes in before its course leaves the
 * screen, so it never lands in the course of another tab.
 */
import { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { isDark as dark, type monaco } from "./monaco";
import { useEditor } from "../store/editor";
import { onLeave } from "../store/docs";
import { stringify, syntaxErrorAt } from "../course/serialize";
import { BarTools } from "../common/ViewBar";
import { Tool } from "../common/Tool";
import { FoldAllIcon, FormatIcon, SearchIcon, SuggestIcon, UnfoldAllIcon } from "../ui/icons";
import { openSidebar } from "../common/sidebar";
import { difference, nodeAt, outline } from "./outline";
import { t } from "../i18n";
import { jsonEditor, trackEditor } from "./ref";

/** Another text in place of the one there, changing only what differs, so that what is folded stays so. */
function put(editor: monaco.editor.IStandaloneCodeEditor, text: string) {
  const model = editor.getModel()!;
  // Monaco counts what it holds, whose line ends may be "\r\n".
  const next = text.replace(/\r?\n/g, model.getEOL());
  const { from, to, text: put } = difference(model.getValue(), next);
  if (from === to && !put) return;
  const [start, end] = [model.getPositionAt(from), model.getPositionAt(to)];
  editor.executeEdits("store", [{ range: { startLineNumber: start.lineNumber, startColumn: start.column, endLineNumber: end.lineNumber, endColumn: end.column }, text: put }]);
}

/** The names of the first level stand out, with a line between them, and a fine one between the nodes. */
function markSections(editor: monaco.editor.IStandaloneCodeEditor) {
  const marks = editor.createDecorationsCollection();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const draw = () => {
    const { sections, nodes } = outline(editor.getValue());
    const line = (number: number, className: string) => ({ range: { startLineNumber: number, startColumn: 1, endLineNumber: number, endColumn: 1 }, options: { isWholeLine: true, className } });
    marks.set([
      ...sections.map(({ name, from, column }) => ({ range: { startLineNumber: from, startColumn: column, endLineNumber: from, endColumn: column + name.length + 2 }, options: { inlineClassName: "egf-top" } })),
      ...sections.filter((s, i) => i > 0 && sections[i - 1].to < s.from).map((s) => line(s.from, "egf-next")),
      ...nodes.map((n) => line(n, "egf-node")),
    ]);
  };
  draw();
  const typed = editor.onDidChangeModelContent(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, 80);
  });
  editor.onDidDispose(() => {
    clearTimeout(timer);
    typed.dispose();
  });
}

/** The time a second click takes to come: the inspector, on its way in, would move the text from under it. */
const SECOND_CLICK = 300;

/** A click on a node's text opens the inspector on it. `ready`: what was typed is in the course, and is right JSON. */
function openClicked(editor: monaco.editor.IStandaloneCodeEditor, ready: () => boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  editor.onMouseDown(() => clearTimeout(timer));
  editor.onMouseUp(({ event, target }) => {
    const { position, element } = target;
    // Only the text: not the numbers, the arrows that fold, the scrollbar or the search box.
    if (!event.leftButton || !position || !element?.closest(".view-lines")) return;
    // Text picked by dragging is to be copied or changed.
    if (event.detail < 2 && !editor.getSelection()?.isEmpty()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const model = editor.getModel();
      if (!model || !ready()) return;
      const index = nodeAt(model.getValue(), model.getOffsetAt(position));
      const { course, select } = useEditor.getState();
      const id = index === null ? undefined : course?.nodes?.[index]?.id;
      if (typeof id !== "string") return;
      select({ nodes: [id], edge: null });
      openSidebar(true);
    }, SECOND_CLICK);
  });
  editor.onDidDispose(() => clearTimeout(timer));
}

export default function JsonTab() {
  const course = useEditor((s) => s.course);
  const style = useEditor((s) => s.style);
  const docId = useEditor((s) => s.docId);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const lastPushed = useRef<unknown>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef<string | null>(null);

  // The store changed (canvas, inspector, undo): show it, unless it is what we just typed.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !course || course === lastPushed.current) return;
    const text = stringify(course, style);
    if (editor.getValue() !== text) {
      const selection = editor.getSelection();
      put(editor, text);
      if (selection) editor.setSelection(selection);
      setParseError(null);
    }
  }, [course, style]);

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    jsonEditor.current = editor;
    editor.onDidDispose(trackEditor(editor));
    markSections(editor);
    openClicked(editor, () => {
      commit();
      return !syntaxErrorAt(editor.getValue());
    });
  };

  /** What was typed, into the course; reads the store, not the render, as it may run on the way out. */
  const commit = useRef(() => {
    clearTimeout(timer.current);
    const value = pending.current;
    pending.current = null;
    if (value === null) return;
    try {
      const parsed = JSON.parse(value);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(t("json.notObject"));
      setParseError(null);
      const { course: current, style: currentStyle, replace } = useEditor.getState();
      if (current && stringify(current, currentStyle) === value) return;
      lastPushed.current = parsed;
      replace(parsed, "json");
    } catch (e) {
      const at = e instanceof SyntaxError ? syntaxErrorAt(value) : null;
      setParseError(at ? t("json.at", at) : (e as Error).message);
    }
  }).current;

  useEffect(() => {
    const stop = onLeave(commit);
    return () => {
      stop();
      commit();
      if (jsonEditor.current === editorRef.current) jsonEditor.current = null;
    };
  }, [commit]);

  const onChange = (value: string | undefined) => {
    pending.current = value ?? "";
    clearTimeout(timer.current);
    timer.current = setTimeout(commit, 450);
  };

  const run = (id: string, args?: unknown) => {
    const editor = editorRef.current;
    editor?.focus();
    return editor?.getAction(id)?.run(args);
  };
  // Everything closed but the course itself: its first level stays in sight.
  const foldAll = async () => {
    await run("editor.foldAll");
    await run("editor.unfold", { selectionLines: [0], levels: 1 });
    editorRef.current?.setScrollTop(0);
  };
  // The text as the editor writes the course, in the style of its file.
  const format = () => {
    const editor = editorRef.current;
    commit();
    const { course: current, style: currentStyle } = useEditor.getState();
    if (editor && current && !syntaxErrorAt(editor.getValue())) put(editor, stringify(current, currentStyle));
  };

  if (!course) return null;
  return (
    <div className="json-tab">
      <BarTools>
        <Tool id="search" icon={<SearchIcon />} label={t("json.search")} onClick={() => void run("actions.find")} />
        <span className="separator" aria-hidden="true" />
        <Tool id="unfold-all" icon={<UnfoldAllIcon />} label={t("json.unfoldAll")} onClick={() => void run("editor.unfoldAll")} />
        <Tool id="fold-all" icon={<FoldAllIcon />} label={t("json.foldAll")} onClick={() => void foldAll()} />
        <span className="separator" aria-hidden="true" />
        <Tool id="suggest" icon={<SuggestIcon />} label={t("json.suggest")} onClick={() => void run("editor.action.triggerSuggest")} />
        <Tool id="format" icon={<FormatIcon />} label={t("json.format")} disabled={!!parseError} onClick={format} />
      </BarTools>
      {parseError && <div className="notice notice-error json-error">{t("json.invalid")}: {parseError}</div>}
      <Editor
        defaultLanguage="json"
        defaultValue={stringify(course, style)}
        path={`${docId ?? "course"}/course.json`}
        theme={dark() ? "vs-dark" : "vs"}
        onMount={onMount}
        onChange={onChange}
        options={{
          minimap: { enabled: true },
          fontSize: 13,
          tabSize: style.indent.length || 2,
          insertSpaces: !style.indent.includes("\t"),
          wordWrap: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          formatOnPaste: false,
          showFoldingControls: "always",
          foldingHighlight: false,
        }}
      />
    </div>
  );
}
