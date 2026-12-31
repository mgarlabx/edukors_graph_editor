/**
 * The course as the student will see it, with real inference (plan 5.5), and
 * beside it what the author needs to tune it: every call, the student's state,
 * the path and why each branch was taken, and what the course wrote to the
 * console. With the map beside it (the "map-player" tab), the course's map
 * follows the student from step to step, as the server's player_map.php does.
 * Its steps take no clicks here; it can be dragged and zoomed.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { isPreviewTab, useEditor } from "../store/editor";
import { usePrefs } from "../store/prefs";
import { useUi } from "../store/ui";
import { useResizable } from "../ui/resize";
import { currentState, usePreview, withWritten, type CallLog, type ConsoleLevel, type PlayerState } from "./session";
import { previewHtml } from "./shim";
import { contextOf, responseKeys, startState, testContextValue, testContextVars } from "../course/graphSettings";
import { currentThisGraph, useCurrentThisGraph } from "../store/thisGraph";
import { ActionDialog, type ActionRequest } from "./ActionDialog";
import { buildViewer } from "../app/export";
import { answer } from "./host";
import { followPreview, onCover, openOnMap, shownNode } from "./follow";
import { BarTools } from "../common/ViewBar";
import { Tool } from "../common/Tool";
import { chooseEdge, summarize } from "../course/condition";
import { keysOfCourse, scaleLabel } from "../course/keys";
import { localize } from "../course/localize";
import { formatCost } from "../ai/client";
import { IconButton, Tabs } from "../ui/controls";
import { ExitFullscreenIcon, RefreshIcon, SidebarIcon } from "../ui/icons";
import { openLink } from "../app/platform";
import { currentTheme, useTheme } from "../app/theme";
import { useFrameDoc } from "../app/frames";
import { stopPresenting } from "../app/present";
import type { Course } from "../schema/types";
import { t } from "../i18n";

type Side = "calls" | "state" | "path" | "console";
type Half = "course" | "map";

const LEVELS: ConsoleLevel[] = ["log", "info", "warn", "error", "debug"];

/** The first time the preview opens with no key, it asks for one (plan 5.5); once per session. */
let askedForKey = false;

/** The context the player is handed: the test context as written, or with the ctx. keys changed by hand in the storage. */
const contextNow = (testContext: string, changes: Parameters<typeof withWritten>[1]) =>
  [...Object.keys(changes.written), ...changes.erased].some((key) => key.startsWith("ctx."))
    ? contextOf(withWritten(testContextVars(testContext) as PlayerState["vars"], changes))
    : testContextValue(testContext);

export function PreviewTab({ withMap = false }: { withMap?: boolean }) {
  const course = useEditor((s) => s.course)!;
  const hasKey = usePrefs((s) => s.hasKey);
  const reload = usePreview((s) => s.reload);
  const seed = usePreview((s) => s.seed);
  const written = usePreview((s) => s.written);
  const erased = usePreview((s) => s.erased);
  const lang = usePreview((s) => s.lang);
  const tab = useEditor((s) => s.tab);
  useInspector();
  const [side, setSide] = useState<Side>("calls");
  const [alone, setAlone] = useState<Half | null>(null);
  const sideOpen = useUi((s) => s.previewSide);
  const presenting = useUi((s) => s.presenting);
  const savedWidth = usePrefs((s) => s.sidebar.preview);
  const { width: sideWidth, handle: sideHandle } = useResizable(savedWidth, 300, 760, (w) =>
    usePrefs.getState().save({ sidebar: { ...usePrefs.getState().sidebar, preview: w } }),
  );
  const frame = useRef<HTMLIFrameElement>(null);
  // An action the player has reached and waits on: its request, and when it came.
  const [asking, setAsking] = useState<{ id: number; request: ActionRequest; at: number; reload: number } | null>(null);
  const [frozen, setFrozen] = useState<Course>(course);
  // The test context (Settings → This course) in the running player, taken in like the course: on request and on save.
  const testContext = useCurrentThisGraph().testContext;
  const [frozenContext, setFrozenContext] = useState(testContext);
  const changed = frozen !== course || frozenContext !== testContext;
  const courseRef = useRef(frozen);
  courseRef.current = frozen;
  const restartRef = useRef(() => {});

  // The page is rebuilt on restart, on "back to node", on a language change and
  // when the author asks for the edited course -- never behind their back.
  const html = useMemo(
    // The player is handed the test context (Settings → This course), as a host hands it the student's, with the ctx.
    // keys changed by hand in the storage: it puts the context's in place of every ctx. key of the state.
    () => previewHtml(frozen, { seed, lang, manualJudges: !hasKey, theme: currentTheme(), context: contextNow(frozenContext, { written, erased }) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reload, frozen, frozenContext, hasKey],
  );
  const playerDoc = useFrameDoc(html);
  // A rebuilt player takes the place of the one before only once its document is there: a frame made any earlier would
  // ask for the old document, already dropped, and stay blank.
  const playerKey = useRef("");
  if (playerDoc.ready) playerKey.current = `${reload} ${playerDoc.src ?? ""}`;

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const m = event.data as {
        edukors?: string;
        id?: number;
        request?: unknown;
        info?: unknown;
        body?: string;
        state?: string;
        cover?: boolean;
        reviewing?: string | null;
        level?: string;
        text?: string;
        at?: number;
        frame?: string;
        title?: string | null;
        href?: string;
      };
      if (m?.edukors === "state" && typeof m.state === "string") {
        let state: PlayerState;
        try {
          state = JSON.parse(m.state);
        } catch {
          return;
        }
        const prev = currentState(usePreview.getState());
        const c = courseRef.current;
        let step = null;
        if (prev && prev.currentId && state.history.length === prev.history.length + 1) {
          const index = chooseEdge(c.edges, prev.currentId, state.vars);
          const edge = c.edges[index];
          step = { from: prev.currentId, to: state.currentId, edge: index, reason: edge ? (edge.when ? summarize(edge.when) : t("canvas.fallback")) : t("preview.end") };
        }
        usePreview.getState().record(state, step);
      }
      if (m?.edukors === "screen") usePreview.getState().setScreen({ cover: m.cover === true, reviewing: typeof m.reviewing === "string" ? m.reviewing : null });
      // WebKit's notice that a ResizeObserver loop was cut short is not the course's.
      if (m?.edukors === "console" && typeof m.text === "string" && !/ResizeObserver loop/.test(m.text)) {
        usePreview.getState().logConsole({
          level: LEVELS.includes(m.level as ConsoleLevel) ? (m.level as ConsoleLevel) : "log",
          // WebKit hides what an error thrown in a sandboxed frame says; the line says why.
          text: /^Script error\.?$/.test(m.text.trim()) ? t("preview.consoleHidden") : m.text,
          frame: m.frame === "step" ? "step" : "player",
          title: typeof m.title === "string" ? m.title : null,
          at: typeof m.at === "number" ? m.at : Date.now(),
        });
      }
      if (m?.edukors === "open" && typeof m.href === "string") void openLink(m.href);
      if (m?.edukors === "action" && typeof m.id === "number" && m.request && typeof m.request === "object")
        setAsking({ id: m.id, request: m.request as ActionRequest, at: Date.now(), reload: usePreview.getState().reload });
      if (m?.edukors === "action-skipped" && m.info && typeof m.info === "object") {
        const info = m.info as { node?: string; service?: string; missing?: string[] };
        usePreview.getState().log({
          node: String(info.node ?? ""),
          kind: "action",
          endpoint: String(info.service ?? ""),
          model: "",
          answered: t("preview.actionSkipped"),
          tokensIn: null,
          tokensOut: null,
          cost: null,
          ms: 0,
          ok: false,
          note: t("preview.actionMissing", { keys: (info.missing ?? []).join(", ") }),
          request: { service: info.service, missing: info.missing },
          response: "",
        });
      }
      if (m?.edukors === "restart") restartRef.current();
      if (m?.edukors === "escape") void stopPresenting();
      if (m?.edukors === "ai" && typeof m.id === "number") {
        const reply = await answer(courseRef.current, currentState(usePreview.getState()), m.body ?? "{}");
        frame.current?.contentWindow?.postMessage({ edukors: "ai-result", id: m.id, ...reply }, "*");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The edited course and test context into the running player, the student kept where they are: on request, and
  // when the course is saved. The player puts the context's ctx. keys in place of those of the kept state.
  const applyEdits = () => {
    const now = useEditor.getState().course;
    if (!now || (now === courseRef.current && testContext === frozenContext)) return;
    const state = currentState(usePreview.getState());
    usePreview.setState((s) => ({ seed: state, reload: s.reload + 1 }));
    setFrozen(now);
    setFrozenContext(testContext);
  };
  // A new student in the course as it is on screen, saved or not: the answers go, what was written by hand in the storage stays.
  const restart = () => {
    const now = useEditor.getState().course;
    if (!now) return;
    const session = usePreview.getState();
    const before = currentState(session);
    const start = startState(now, before?.lang ?? session.lang, testContext);
    session.restart({ ...start, isLanguageChosen: before?.isLanguageChosen === true, vars: withWritten(start.vars, session) });
    setFrozen(now);
    setFrozenContext(testContext);
  };
  restartRef.current = restart;
  const applyRef = useRef(applyEdits);
  applyRef.current = applyEdits;
  useEffect(() => {
    // After the save has been taken in (Common's own listener marks the course saved), for the course on screen.
    const onSaved = () => setTimeout(() => applyRef.current(), 0);
    document.addEventListener("edukors:document-saved", onSaved);
    return () => document.removeEventListener("edukors:document-saved", onSaved);
  }, []);

  // The response given for an action, into the player that waits on it; the call, in Calls. The response is the one
  // the author gave in the dialog, for this run: the test response of the action stays as it was.
  const answerAction = (response: Record<string, unknown>, text: string) => {
    if (!asking) return;
    frame.current?.contentWindow?.postMessage({ edukors: "action-result", id: asking.id, response }, "*");
    const { node, service, parameters } = asking.request;
    const keys = Object.keys(response).length;
    usePreview.getState().log({
      node,
      kind: "action",
      endpoint: service,
      model: "",
      answered: keys ? t("preview.actionAnswered", { n: keys }) : "{}",
      tokensIn: null,
      tokensOut: null,
      cost: null,
      ms: Date.now() - asking.at,
      ok: true,
      note: t("preview.actionNotCalled"),
      request: { service, parameters },
      response: text,
    });
    setAsking(null);
  };
  // A player rebuilt (restart, back to a node, edits taken in) no longer waits on the action it asked about.
  useEffect(() => {
    setAsking((a) => (a && a.reload !== reload ? null : a));
  }, [reload]);

  // The theme reaches the running player as a message, so changing it keeps the student where they are.
  const theme = useTheme();
  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ edukors: "theme", theme }, "*");
  }, [theme]);

  useEffect(() => {
    if (hasKey || askedForKey || !usePrefs.getState().loaded) return;
    askedForKey = true;
    useUi.getState().open("prefs");
  }, [hasKey]);

  return (
    <div className={`preview ${presenting ? "is-presenting" : ""}`}>
      <div className="preview-main">
        {presenting && (
          <IconButton className="preview-present-exit" title={`${t("preview.presentExit")} (Esc)`} onClick={() => void stopPresenting()}>
            <ExitFullscreenIcon />
          </IconButton>
        )}
        {isPreviewTab(tab) && !presenting && (
          <BarTools>
            {!hasKey && (
              <span className="notice notice-warning inline">
                {t("preview.noKey")}{" "}
                <button className="link" onClick={() => useUi.getState().open("prefs")}>
                  {t("preview.configure")}
                </button>
              </span>
            )}
            {changed && <Tool id="apply" className="is-main" icon={<RefreshIcon />} label={t("preview.reload")} onClick={applyEdits} />}
            <Tool id="calls" icon={<SidebarIcon />} label={t("preview.calls")} pressed={sideOpen} onClick={() => useUi.getState().togglePreviewSide()} />
          </BarTools>
        )}
        <div className={`preview-stage ${withMap ? "with-map" : ""} ${withMap && alone ? `alone-${alone}` : ""}`}>
          <iframe
            key={playerKey.current}
            ref={frame}
            className="preview-frame"
            title={t("preview.title")}
            sandbox="allow-scripts allow-popups allow-forms allow-modals allow-popups-to-escape-sandbox"
            src={playerDoc.src}
            srcDoc={playerDoc.srcDoc}
          />
          {withMap && <CourseMap course={frozen} alone={alone} setAlone={setAlone} />}
        </div>
      </div>
      {asking && <ActionDialog key={`${asking.reload}-${asking.id}`} request={asking.request} sample={currentThisGraph().testResponses?.[asking.request.node] ?? ""} onContinue={answerAction} />}
      {sideOpen && (
        <aside className="preview-side" style={{ width: sideWidth }}>
          {sideHandle}
          <Tabs<Side>
            value={side}
            onChange={setSide}
            tabs={[
              { id: "calls", label: t("preview.callsTab") },
              { id: "state", label: t("preview.state") },
              { id: "path", label: t("preview.path") },
              { id: "console", label: <ConsoleLabel /> },
            ]}
          />
          <div className="preview-side-body">
            {side === "calls" && <Calls />}
            {side === "state" && <StudentState course={frozen} />}
            {side === "path" && <PathView course={frozen} />}
            {side === "console" && <ConsoleView />}
          </div>
        </aside>
      )}
    </div>
  );
}

/** What the inspector shows as the student goes along: the info on the cover, then each step. */
function useInspector() {
  const course = useEditor((s) => s.course);
  const docId = useEditor((s) => s.docId);
  // The preview stays mounted behind the other views: coming back to it counts too, and so does any other selection.
  const tab = useEditor((s) => s.tab);
  const selection = useEditor((s) => s.selection);
  const states = usePreview((s) => s.states);
  const screen = usePreview((s) => s.screen);
  const shown = shownNode({ states, screen });
  const inPreview = isPreviewTab(tab);
  useEffect(onCover, [screen.cover, inPreview, docId]);
  useEffect(followPreview, [shown, course, tab, selection]);
}

/**
 * The map of the course beside the player: the viewer, told where the student
 * is every time the player saves -- {edukors: "player-state", state: {currentId,
 * history, lang}}, what assets/player-map.js sends on the server -- and again
 * when it says it is ready. Each half has a button that gives it the whole
 * stage; the other is hidden, never removed, so the player goes on running and
 * the map keeps its view. A click on a step opens it on the author's map.
 */
function CourseMap({ course, alone, setAlone }: { course: Course; alone: Half | null; setAlone: (half: Half | null) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => buildViewer(course, { still: true }), [course]);
  const mapDoc = useFrameDoc(html);
  const states = usePreview((s) => s.states);
  const state = currentState({ states });

  const send = (s: PlayerState | null) => {
    if (!s) return;
    frame.current?.contentWindow?.postMessage({ edukors: "player-state", state: { currentId: s.currentId, history: s.history, lang: s.lang } }, "*");
  };

  useEffect(() => send(state), [state]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as { edukors?: string; node?: unknown } | null;
      if (data?.edukors === "map-ready") send(currentState(usePreview.getState()));
      if (data?.edukors === "map-node" && typeof data.node === "string") openOnMap(data.node);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const button = (half: Half) => {
    const label = alone === half ? t("preview.showBoth") : t(half === "course" ? "preview.growCourse" : "preview.growMap");
    return (
      <button
        type="button"
        className="preview-half-button"
        data-half={half}
        title={label}
        aria-label={label}
        aria-pressed={alone === half}
        onClick={() => setAlone(alone === half ? null : half)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 5l6 7-6 7" />
          <path d="M12 5l6 7-6 7" />
        </svg>
      </button>
    );
  };

  return (
    <>
      {button("course")}
      <iframe ref={frame} className="preview-map" title={t("preview.map")} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" src={mapDoc.src} srcDoc={mapDoc.srcDoc} />
      {button("map")}
    </>
  );
}

function Calls() {
  const calls = usePreview((s) => s.calls);
  const notJudged = usePreview((s) => s.notJudged);
  const [open, setOpen] = useState<CallLog | null>(null);
  const total = calls.reduce((sum, c) => sum + (c.cost ?? 0), 0);
  return (
    <div>
      <div className="row small muted">
        {t("preview.callCount", { n: calls.length })} · {formatCost(total)}
        <span className="spacer" />
        <button className="link" onClick={() => usePreview.getState().clearLog()}>
          {t("preview.clear")}
        </button>
      </div>
      {notJudged.map((n, i) => (
        <div key={i} className="notice notice-warning">
          <strong>{n.node}</strong> {t("preview.notJudged")}: {n.reason}
        </div>
      ))}
      <table className="table small">
        <thead>
          <tr>
            <th>{t("preview.node")}</th>
            <th>{t("preview.endpoint")}</th>
            <th>{t("preview.model")}</th>
            <th>tokens</th>
            <th>$</th>
            <th>ms</th>
          </tr>
        </thead>
        <tbody>
          {calls.map((c) => (
            <tr key={c.id} className={`clickable ${c.ok ? "" : "is-error"}`} onClick={() => setOpen(c)} title={c.note}>
              <td>
                {c.node} <span className="muted">{c.kind}</span>
              </td>
              <td>{c.endpoint}</td>
              <td className="ellipsis">{c.answered || c.model}</td>
              <td>{c.tokensIn ?? "—"}/{c.tokensOut ?? "—"}</td>
              <td>{formatCost(c.cost)}</td>
              <td>{c.ms}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && (
        <div className="call-detail">
          <div className="row">
            <strong>
              {open.node} · {open.endpoint} · {open.at}
            </strong>
            <span className="spacer" />
            <button className="link" onClick={() => setOpen(null)}>
              ×
            </button>
          </div>
          {open.note && <div className={`notice ${open.ok ? "" : "notice-error"}`}>{open.note}</div>}
          <div className="field-label">{t("preview.sent")}</div>
          <pre className="code-block">{JSON.stringify(open.request, null, 2)}</pre>
          <div className="field-label">{t("preview.raw")}</div>
          <pre className="code-block">{prettyJson(open.response)}</pre>
        </div>
      )}
    </div>
  );
}

const prettyJson = (raw: string) => {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
};

function StudentState({ course }: { course: Course }) {
  const states = usePreview((s) => s.states);
  const state = currentState({ states });
  const testResponses = useCurrentThisGraph().testResponses;
  const keys = useMemo(
    () => new Map([...keysOfCourse(course, course.info["source-language"]), ...responseKeys(course, testResponses ?? {})].map((k) => [k.key, k])),
    [course, testResponses],
  );
  if (!state) return <p className="muted">{t("preview.notStarted")}</p>;
  const entries = Object.entries(state.vars ?? {});
  return (
    <div>
      <p className="small">
        {t("preview.current")}: <strong>{state.currentId ?? t("preview.finished")}</strong> · {t("preview.lang")}: {state.lang}
      </p>
      <table className="table small">
        <thead>
          <tr>
            <th>{t("preview.key")}</th>
            <th>{t("preview.value")}</th>
            <th>{t("preview.scale")}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([k, v]) => {
            const info = keys.get(k);
            return (
              <tr key={k}>
                <td>
                  <code>{k}</code>
                </td>
                <td className="value-cell">{typeof v === "string" ? (v.length > 160 ? `${v.slice(0, 160)}…` : v) : JSON.stringify(v)}</td>
                <td className="muted">{info ? scaleLabel(info) : k.includes("~spread") ? t("preview.spread") : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PathView({ course }: { course: Course }) {
  const steps = usePreview((s) => s.steps);
  const states = usePreview((s) => s.states);
  const lang = useEditor((s) => s.canvasLang);
  const state = currentState({ states });
  const reveal = useEditor((s) => s.reveal);
  if (!state) return <p className="muted">{t("preview.notStarted")}</p>;
  const title = (id: string | null) => (id ? localize(course.nodes.find((n) => n.id === id)?.title, lang) : t("preview.finished"));
  const visited = [...new Set(state.history)];
  return (
    <div>
      <p className="small muted">{t("preview.pathHint")}</p>
      <ol className="path-list">
        {steps.map((s, i) => (
          <li key={i}>
            <button className="link" onClick={() => reveal({ node: s.from })}>
              {s.from}
            </button>{" "}
            → <strong>{s.to ?? "■"}</strong> <span className="muted">{title(s.to)}</span>
            <div className="small">
              <span className="edge-order">{s.edge === -1 ? "—" : `#${s.edge}`}</span> <code>{s.reason}</code>
            </div>
          </li>
        ))}
      </ol>
      <div className="field-label">{t("preview.backTo")}</div>
      <div className="chips">
        {[...visited, ...(state.currentId ? [state.currentId] : [])].map((id) => (
          <button key={id} className="chip" onClick={() => usePreview.getState().goBack(id)} title={title(id)}>
            ↩ {id}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The tab's name, with the count of errors when there are any. */
function ConsoleLabel() {
  const errors = usePreview((s) => s.console.filter((e) => e.level === "error").length);
  return (
    <>
      {t("preview.console")}
      {errors > 0 && <span className="console-errors"> {errors}</span>}
    </>
  );
}

/** What the course wrote to the console, oldest first, as it runs. */
function ConsoleView() {
  const entries = usePreview((s) => s.console);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current?.closest(".preview-side-body");
    if (box) box.scrollTop = box.scrollHeight;
  }, [entries.length]);
  return (
    <div>
      <div className="row small muted">
        {t("preview.consoleCount", { n: entries.length })}
        <span className="spacer" />
        <button className="link" onClick={() => usePreview.getState().clearConsole()} disabled={!entries.length}>
          {t("preview.clear")}
        </button>
      </div>
      {!entries.length && <p className="small muted">{t("preview.consoleEmpty")}</p>}
      <div className="console-list" ref={list}>
        {entries.map((e) => (
          <div key={e.id} className={`console-line level-${e.level}`}>
            <span className="muted">{e.at}</span>
            <span className="muted console-from" title={e.frame === "step" ? (e.title ?? t("preview.consoleStep")) : t("preview.consolePlayer")}>
              {e.frame === "step" ? (e.title ?? t("preview.consoleStep")) : t("preview.consolePlayer")}
            </span>
            <pre>{e.text}</pre>
          </div>
        ))}
      </div>
    </div>
  );
}
