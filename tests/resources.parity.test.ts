/**
 * The shared resources in the editor against the site that publishes the courses (public_html/graphs): the editor reports
 * an error exactly when the site's validate.php would refuse the course, and both make the same page of what they accept.
 * The two are independent code (never copy one over the other): this only reads the site's. Without it, or without PHP,
 * the tests are skipped; EDUKORS_GRAPHS_SITE says where it is.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { composeHtml, composeMarkdown, escapeHtml } from "../src/course/resources";
import { renderMarkdown } from "../src/inspector/markdown";
import { diagnose } from "../src/validate";
import { hasPhp } from "./helpers";

const SITE = process.env.EDUKORS_GRAPHS_SITE ?? "";
const available = hasPhp && !!SITE && existsSync(join(SITE, "src", "resources.php"));

/** Where the editor is stricter on purpose: a data: link opens a document of its own; an open <style> swallows the listed scripts. */
const STRICTER = ['wrap used <a href="data:text/html,x">{{SLOT}}</a>', "html2 <style>a</style>{{MSG: add}}<style>"];
/** Where the site puts the text in the comment, its first {{SLOT}}. */
const OTHER_PAGE = ["wrap2 <!-- {{SLOT}} --><b>{{SLOT}}</b>"];

// ------------------------------------------------------------- the courses ----

const PNG ="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const loc=(en:string,pt?:string)=>pt===undefined?[{lang:"en",text:en}]:[{lang:"en",text:en},{lang:"pt",text:pt}];
const lib=()=>({styles:{base:"p{}"},scripts:{count:"let n=0;"},assets:{dot:PNG,wav:"data:audio/wav;base64,UklGRgAAAABXQVZFZm10IA=="},
 templates:{bold:"<strong>{{SLOT}}</strong>",ev:'<p title="{{MSG: add}}">{{MSG: add}}</p>',sty:"{{STYLE: base}}<i>x</i>"},
 messages:{add:loc('Add & "x" <b>','Somar'),rich:loc("[[bold]]A <i>[[/bold]] b","b [[bold]]A[[/bold]]"),empty:loc("full",""),stor:loc("{{STORAGE: ctx.a}} {{MSG: add}}","s")}});
const mk=(type:string,content:any,over:any={})=>{const id=({"static-html":"sh1","static-md":"sm1","dynamic-md":"dm1"} as any)[type];const r:any=lib();for(const k in over)r[k]={...r[k],...over[k]};
 return {info:{"course-id":"ba3c1864-0f90-48f5-82e1-1d9b547ca965","source-language":"en","other-languages":["pt"],title:loc("T","T"),author:"A",version:"1.0.0",date:"2026-12-21",start:id},resources:r,nodes:[{id,type,title:loc("T","T"),content}],edges:[]}};
const h=(html:string,over?:any,more:any={})=>mk("static-html",{html,...more},over), m=(markdown:string,over?:any)=>mk("static-md",{markdown},over);
const bodies=["x","{{MSG: add}}","{{MSG:add}}","{{MSG:\tadd }}","{{ MSG: add}}","{{msg: add}}","{{MSG: }}","{{MSG add}}","{{MSG: 1a}}","{{MSG: nope}}","{{MSG: empty}}","{{MSG: stor}}","{{RICH: rich}}","{{RICH: add}}","{{SLOT}}","{{TEMPLATE: ev}}","{{TEMPLATE: bold}}","{{TEMPLATE: sty}}","{{TEMPLATE: sty}}{{STYLE: base}}","{{ASSET: dot}}","{{STORAGE: ctx.a}}","{{STORAGE: f9.x}}","{{FOO: x}}",
 '<img src="{{ASSET: dot}}">',"<img src='{{ASSET: dot}}' alt='{{MSG: add}}'>","<img src={{ASSET: dot}}>",'<img src=" {{ASSET: dot}}">','<img src="{{ASSET: wav}}">','<audio src="{{ASSET: wav}}"></audio>','<audio src="{{ASSET: dot}}"></audio>','<video><source src="{{ASSET: wav}}"></video>','<source src="{{ASSET: dot}}">','<picture><source srcset="{{ASSET: dot}}"></picture>','<input type="image" src="{{ASSET: dot}}">','<svg><image href="{{ASSET: dot}}"/></svg>','<IMG SRC="{{ASSET: dot}}">',
 '<a href="{{MSG: add}}">x</a>','<b title="a {{MSG: add}} b">x</b>','<b data-x="{{MSG: add}}">x</b>','<b aria-label="{{MSG: add}}">x</b>','<b aria-description="{{MSG: add}}">x</b>','<input placeholder="{{MSG: add}}">','<input value="{{MSG: add}}">','<b TITLE="{{MSG: add}}">x</b>','<b title="{{RICH: rich}}">x</b>','<b title="{{TEMPLATE: ev}}">x</b>','<b {{MSG: add}}>x</b>','<{{MSG: add}}>x','<b title={{MSG: add}}>x</b>','<b title="{{STORAGE: ctx.a}}">x</b>','<b onclick="{{STORAGE: ctx.a}}">x</b>',
 "<!-- {{MSG: nope}} -->","<!-- open {{MSG: add}}","<pre>{{MSG: nope}}</pre>","<code>{{ MSG: x}}</code>","<script>'{{MSG: nope}}'</script>","<style>{{MSG: nope}}</style>","<code>open {{MSG: add}}","<textarea>{{MSG: add}}</textarea>","<textarea>{{RICH: rich}}</textarea>","<textarea><b>{{MSG: add}}</b></textarea>","<title>{{MSG: add}}</title>","<svg><title>{{MSG: add}}</title></svg>","<svg><text>{{RICH: rich}}</text></svg>","<svg><title>{{RICH: rich}}</title></svg>","<select><option>{{MSG: add}}</option></select>","<option>{{RICH: rich}}</option>","<noscript>{{MSG: add}}</noscript>","<iframe>{{MSG: add}}</iframe>",
 "a < b {{MSG: add}}","<b title='a > b'>{{MSG: add}}</b>",'<b title="open {{MSG: add}}',"<p {{MSG: add}}","<PRE>{{MSG: nope}}</PRE>{{MSG: add}}","<codex>{{MSG: add}}</codex>","<x-code>{{MSG: add}}</x-code>","</p>{{MSG: add}}","<?php {{MSG: add}} ?>","<!doctype html>{{MSG: add}}","{{{MSG: add}}}","{{MSG: add}}{{MSG: add}}","{{MSG: constructor}}","{{TEMPLATE: constructor}}","é {{MSG: add}} ü <b title=\"ç {{MSG: add}}\">ã</b>"];
const mds=["{{MSG: add}}","**{{MSG: add}}**","{{MSG: empty}}|","{{MSG: stor}}","![]({{ASSET: dot}})","![{{MSG: add}}]({{ASSET: dot}})","![a]( {{ASSET: dot}} )",'![a]({{ASSET: dot}} "t")',"![a]({{ASSET: wav}})","[x]({{ASSET: dot}})","{{ASSET: dot}}","[{{MSG: add}}](https://a.org)","[a](https://a.org/{{MSG: add}})","<b>{{MSG: add}}</b>",'<b title="{{MSG: add}}">x</b>','<img src="{{ASSET: dot}}">',"<div>\n{{MSG: add}}\n</div>","`{{MSG: nope}}`","``{{MSG: nope}}``","```\n{{MSG: nope}}\n```","~~~\n{{MSG: nope}}\n~~~","    {{MSG: nope}}","$$ {{MSG: add}} $$","$a$ {{MSG: add}} $b$","# {{MSG: add}}","- {{MSG: add}}\n- b","|a|b|\n|-|-|\n|{{MSG: add}}|x|","{{RICH: rich}}","{{TEMPLATE: ev}}","{{STYLE: base}}","{{SLOT}}","{{ MSG: add }}","{{MSG: nope}}","<!-- {{MSG: nope}} -->","<code>{{MSG: nope}}</code>","\\{{MSG: add}}","{{STORAGE: ctx.a}}","a\n{{MSG: add}}\nb","> {{MSG: add}}","{{MSG: add}} `x` {{MSG: add}}","[r]: https://a.org/{{MSG: add}}\n\n[r]","https://a.org/{{MSG: add}}","![a][i]\n\n[i]: {{ASSET: dot}}","é {{MSG: add}} ü"];
const C: Record<string, any> = {};
bodies.forEach(b=>C["html "+b]=h(b)); mds.forEach(b=>C["md "+b]=m(b));
const wraps=["<b>{{SLOT}}</b>","{{SLOT}}","<div>{{SLOT}}</div>","<button>{{SLOT}}</button>",'<a href="https://a.org">{{SLOT}}</a>','<a href="javascript:x">{{SLOT}}</a>','<a href="data:text/html,x">{{SLOT}}</a>',"<b onclick=x>{{SLOT}}</b>","<b>{{SLOT}}","{{SLOT}}</b>","<b>{{SLOT}}{{SLOT}}</b>","<b title='{{SLOT}}'>x</b>","<b>{{SLOT}}{{MSG: add}}</b>","<b>{{SLOT}}{{STORAGE: ctx.a}}</b>",'<img src="{{ASSET: dot}}">{{SLOT}}',"<svg><circle/></svg>{{SLOT}}","<tspan>{{SLOT}}</tspan>","<code>{{SLOT}}</code>","<label>{{SLOT}}</label>","<!-- c --><b>{{SLOT}}</b>","<b style='color:red'>{{SLOT}}</b>","<B>{{SLOT}}</B>","<b>{{SLOT}}</b><br>","<p>no slot</p>","<font>{{SLOT}}</font>","<ruby>{{SLOT}}<rt>x</rt></ruby>"];
wraps.forEach(w=>C["wrap used "+w]=h("{{RICH: rich}}",{templates:{bold:w}})); 
C["wrap unused bad"]=h("x",{templates:{w:"<div>{{SLOT}}</div>"}});
const over:Record<string,any>={cycle:{templates:{a:"{{TEMPLATE: b}}",b:"{{TEMPLATE: a}}"}},"self":{templates:{a:"{{TEMPLATE: a}}"}},"unused tpl missing":{templates:{a:"{{TEMPLATE: zz}}"}},"unused tpl missing msg":{templates:{a:"{{MSG: zz}}"}},"css url import":{styles:{a:"@import url(x)"}},"css comment import":{styles:{a:"/* @import */p{}"}},"js import":{scripts:{a:'import "x"'}},"js dyn import":{scripts:{a:'import("x")'}},"js import word":{scripts:{a:'const s="please import {a} from here";'}},"js fetch":{scripts:{a:'fetch("https://a.org")'}},"js comment script":{scripts:{a:'x="<!--<script>"'}},"css close":{styles:{a:"</STYLE>"}},"js close":{scripts:{a:"</script >"}},"empty style":{styles:{a:""}},"bad id":{styles:{"1a":"p{}"}},"id dot":{styles:{"a.b-c_d":"p{}"}},"asset url":{assets:{a:"https://a"}},"asset bytes":{assets:{a:"data:image/png;base64,AAAA"}},"asset b64":{assets:{a:"data:image/png;base64,A*A="}},"asset empty":{assets:{a:"data:image/png;base64,"}},"asset unknown type":{assets:{a:"data:font/woff2;base64,AAAA"}},"asset text":{assets:{a:"data:text/html;base64,AAAA"}},"asset params":{assets:{a:"data:image/svg+xml;charset=utf-8;base64,PHN2Zz4="}},"asset b64 pad":{assets:{a:"data:font/x;base64,AB=="}},"msg nosource":{messages:{a:[{lang:"pt",text:"x"}]}},"msg twice":{messages:{a:[...loc("a"),...loc("b")]}},"msg fr":{messages:{a:[...loc("a"),{lang:"fr",text:"x"}]}},"msg empty src":{messages:{a:loc("","")}},"msg extra":{messages:{a:[{lang:"en",text:"x",x:1}]}},"msg []":{messages:{a:[]}},"msg str":{messages:{a:"x"}},"unknown cat":{fonts:{a:"x"}},"unused bad markers":{messages:{a:loc("[[bold]]x")}}};
for(const k in over)C["def "+k]=h("x",over[k]);
const rich:Record<string,any>={open:loc("[[bold]]x","[[bold]]x[[/bold]]"),crossed:loc("[[bold]][[b2]]x[[/bold]][[/b2]]"),nested:loc("[[bold]][[b2]]x[[/b2]][[/bold]]","[[b2]][[bold]]x[[/bold]][[/b2]]"),lost:loc("[[bold]]x[[/bold]]","x"),none:loc("[[zz]]x[[/zz]]"),ptopen:loc("[[bold]]x[[/bold]]","x[[/bold]]"),order:loc("[[bold]]a[[/bold]][[b2]]b[[/b2]]","[[b2]]b[[/b2]][[bold]]a[[/bold]]"),odd:loc("[[ bold ]]x [[1]]")};
for(const k in rich)C["rich "+k]=h("{{RICH: q}}",{messages:{q:rich[k]},templates:{b2:"<i>{{SLOT}}</i>"}});
const shapes:Record<string,any>={"item+html":{item:loc("x","x"),html:"x"},"item+messages":{item:loc("x","x"),messages:{}},"html+template":{html:"x",template:"ev"},none:{messages:{}},"styles only":{styles:["base"]},"empty html":{html:""},"tpl":{template:"ev"},"tpl wrapper":{template:"bold"},"tpl missing":{template:"zz"},"styles dup":{html:"x",styles:["base","base"]},"styles []":{html:"x",styles:[]},"styles str":{html:"x",styles:"base"},"styles num":{html:"x",styles:[1]},"styles miss":{html:"x",styles:["zz"]},"scripts ok":{html:"x",scripts:["count"]},"local":{html:"{{MSG: add}}",messages:{add:loc("L & l")}},"local empty":{html:"x",messages:{}},"markdown":{markdown:"x"},"tpl num":{template:1},"local unused fr":{html:"x",messages:{a:[...loc("a"),{lang:"fr",text:"x"}]}}};
for(const k in shapes)C["shape "+k]=mk("static-html",shapes[k]);
for(const [k,t] of Object.entries({ok:"{{MSG: add}} {{STORAGE: ctx.a}}",miss:"{{MSG: zz}}",rich:"{{RICH: rich}}",slot:"{{SLOT}}",tpl:"{{TEMPLATE: ev}}",sp:"{{ MSG: add}}",code:"`{{MSG: zz}}`",html:"<b title={{MSG: add}}>",cmt:"<!-- {{MSG: zz}} -->"})){C["prompt+ "+k]=mk("dynamic-md",{prompt:loc(t),messages:{}});C["prompt- "+k]=mk("dynamic-md",{prompt:loc(t)});}

const bomb:any={t0:"x"};for(let i=1;i<=40;i++)bomb["t"+i]=`{{TEMPLATE: t${i-1}}}`.repeat(2);
C["bomb"]=mk("static-html",{template:"t40"},{templates:bomb});C["bomb html"]=h("{{TEMPLATE: t40}}",{templates:bomb});C["bomb unused"]=h("x",{templates:bomb});
for(const w of ['<a href="p.html">{{SLOT}}</a>','<a href="/p?x=1&amp;y=2">{{SLOT}}</a>','<a href="java&#115;cript:x()">{{SLOT}}</a>','<a href=" javascript:x()">{{SLOT}}</a>','<a href="#x">{{SLOT}}</a>','<svg><text>{{SLOT}}</text></svg>','<!-- {{SLOT}} --><b>{{SLOT}}</b>','<b>{{SLOT}}</b','<b title="{{MSG: add}}">{{SLOT}}</b>'])C["wrap2 "+w]=h("{{RICH: rich}}",{templates:{bold:w}});
for(const b of ["</b","x </p","<code>a</code x>{{MSG: add}}","<script>x</script\n>{{MSG: add}}","<textarea>{{MSG: add}}","<!-- a --> <!-- b","{{Template: ev}}","{{MSG: add","{{SLOT }}","{{slot}}","{{RICH rich}}","<b title='{{msg: add}}'>x</b>","<!--{{msg: x}}-->","{{MSG:\nadd}}","<b\n title=\"{{MSG: add}}\"\n>x</b>","<a title=x{{MSG: add}}>x</a>","{{MSGS: x}}","<br/>{{MSG: add}}","<b title = \"{{MSG: add}}\">x</b>","<style>a</style>{{MSG: add}}<style>","<1>{{MSG: add}}","<!-->{{MSG: add}}"])C["html2 "+b]=h(b);
for(const b of ["<div>{{MSG: add}}</div>","<p align=center>\n{{MSG: add}} {{STORAGE: ctx.a}}\n</p>","{{msg: add}}","[a]({{ MSG: x}})","<b title='{{ MSG: add}}'>x</b>","![a]({{ ASSET: dot}})","<b class='{{STYLE: base}}'>x</b>","<table><tr><td>{{MSG: add}}</td></tr></table>","<div>\n\n**{{MSG: add}}**\n\n</div>","<textarea>{{MSG: add}}</textarea>","<!-- a -->{{MSG: add}}","a < b {{MSG: add}}","[{{ASSET: dot}}](x)","![{{RICH: rich}}]({{ASSET: dot}})","<script>{{MSG: x}}</script>","1. {{MSG: add}}\n2. ![]({{ASSET: dot}})"])C["md2 "+b]=m(b);

// ------------------------------------------------------------ the comparison ----

describe.skipIf(!available)("shared resources, against the site", () => {
  const reports: Record<string, { errors: string[]; warnings: string[] }> = available
    ? JSON.parse(execFileSync("php", [join(__dirname, "php/validator.php"), join(SITE, "src"), "--many"], { input: JSON.stringify(C), encoding: "utf8", maxBuffer: 1e8 }))
    : {};
  const site = Object.fromEntries(Object.entries(reports).map(([k, r]) => [k, r.errors]));
  const editorErrors = (course: any) => diagnose(course).issues.filter((i) => i.level === "error");

  it("an error here exactly when the site refuses the course", () => {
    const differ = Object.keys(C).filter((k) => !!editorErrors(C[k]).length !== !!site[k].length);
    expect(differ.sort()).toEqual([...STRICTER].sort());
  });

  it("the same resources and messages nobody uses, in the courses both accept", () => {
    const both = Object.keys(C).filter((k) => !site[k].length && !editorErrors(C[k]).length);
    const ours = (k: string) => diagnose(C[k]).issues.filter((i) => i.code === "rule.resource-unused" || i.code === "rule.message-unused").map((i) => i.where);
    const theirs = (k: string) => reports[k].warnings.filter((w) => w.includes(": is never used")).map((w) => w.slice(0, w.indexOf(": is never used")));
    expect(both.length).toBeGreaterThan(100);
    expect(both.filter((k) => ours(k).sort().join("\n") !== theirs(k).sort().join("\n"))).toEqual([]);
    expect(both.flatMap(theirs).length).toBeGreaterThan(100);
  });

  it("the same page, in every language", () => {
    const page = readFileSync(join(SITE, "assets", "course_player.html"), "utf8");
    const from = page.indexOf("class Resources {");
    const Theirs = new Function(`${page.slice(from, page.indexOf("\n}\n", from) + 2)}; return Resources;`)();
    const vars: Record<string, string> = { "ctx.a": `<i>"&' {{MSG: add}}` };
    const differ = new Set<string>();
    let compared = 0;
    for (const [k, course] of Object.entries(C)) {
      const { type, content } = course.nodes[0];
      if (content.item || !type.startsWith("static") || site[k].length || editorErrors(course).length) continue;
      for (const lang of ["en", "pt"]) {
        const scope = { resources: course.resources, messages: content.messages, lang, source: "en", storage: (key: string) => escapeHtml(vars[key] ?? "") };
        const theirs = new Theirs(course.resources, "en");
        const made = composeMarkdown(content, scope);
        const [ours, other] = type === "static-html" ? [composeHtml(content, scope), theirs.html(content, lang, vars)] : [made.finish(renderMarkdown(made.text)), theirs.markdown(content, lang, vars, renderMarkdown)];
        compared++;
        if (ours !== other) differ.add(k);
      }
    }
    expect(compared).toBeGreaterThan(200);
    expect([...differ]).toEqual(OTHER_PAGE);
  });
});
