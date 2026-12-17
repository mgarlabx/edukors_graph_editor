/**
 * The test context's JSON, in Monaco: checked as it is typed, with a chevron beside each object and list to fold
 * it. Loaded on demand, so Monaco stays out of the first load.
 */
import { useEffect, useRef } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { isDark, type monaco } from "../json/monaco";
import { trackEditor } from "../json/ref";

export default function TestContextEditor({ value, docId, onChange }: { value: string; docId: string; onChange: (text: string) => void }) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);

  // A change made from outside (the format button, another tab): the editor shows it, the cursor kept where it can be.
  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== value) editor.setValue(value);
  }, [value]);

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    editor.onDidDispose(trackEditor(editor));
  };

  return (
    <div className="test-context-editor nokey">
      <Editor
        defaultLanguage="json"
        defaultValue={value}
        path={`${docId}/test-context.json`}
        theme={isDark() ? "vs-dark" : "vs"}
        onMount={onMount}
        onChange={(v) => onChange(v ?? "")}
        options={{
          minimap: { enabled: false },
          fontSize: 12.5,
          tabSize: 2,
          insertSpaces: true,
          wordWrap: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          lineNumbersMinChars: 3,
          folding: true,
          showFoldingControls: "always",
          renderLineHighlight: "none",
        }}
      />
    </div>
  );
}
