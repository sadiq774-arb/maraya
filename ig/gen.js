/*
 * مولّد منشورات إنستقرام اليومية — «مرايا الضاد للتعلم الذاتي»
 * الاستعمال:  node ig/gen.js [YYYY-MM-DD] [مجلد_الإخراج]
 * يولّد خمسة منشورات لليوم المحدد (الافتراضي: اليوم بتوقيت البحرين) من ig/bank.json،
 * كل منشور صورة أو صورتان بمقاس 1080×1350، مع ملف نصوص المنشورات (captions.txt).
 * الاختيار ثابت لكل تاريخ، فلا يتكرر المحتوى إلا بعد استنفاد البنك.
 */
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const HERE = __dirname;
const BANK = JSON.parse(fs.readFileSync(path.join(HERE, "bank.json"), "utf8"));
BANK.quiz = BANK.quiz.filter(q => q.q.length >= 28 && !/^(الدرس المستفاد|الفكرة|العنوان)[:：]?$/.test(q.q));
const START = Date.UTC(2026, 11, 27); // اليوم الأول للسلسلة
const LINK = "sadiq774-arb.github.io/maraya";
const NAME = "مرايا الضاد للتعلم الذاتي";
const AR = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
const esc = s => String(s == null ? "" : s).replace(/^[\s.…]+/, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LET = ["أ", "ب", "ج", "د"];
const LI = n => (n || "").startsWith("ال") ? "ل" + n.slice(1) : "ل" + n; // للخنساء / لطرفة / لعبد الله
const clean = s => String(s || "").replace(/^[\s.…]+/, "");

function todayBahrain() {
  const d = new Date(Date.now() + 3 * 3600e3);
  return d.toISOString().slice(0, 10);
}
// خلط ثابت ببذرة
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function shuffled(arr, seed) { const a = arr.slice(), r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pick(list, seed, day) { const cycle = Math.floor(day / list.length), sh = shuffled(list, seed + cycle * 7919); return sh[day % list.length]; }
function shuffleOpts(opts, correctIdx, seed) {
  const idx = shuffled(opts.map((_, i) => i), seed);
  return { o: idx.map(i => opts[i]), a: idx.indexOf(correctIdx) };
}

const FONT = f => "data:font/ttf;base64," + fs.readFileSync(path.join(HERE, "fonts", f)).toString("base64"); // مضمّنة لتعمل في أي بيئة
const CSS = `
@font-face{font-family:Amiri;src:url('${FONT("Amiri-Regular.ttf")}');font-weight:400}
@font-face{font-family:Amiri;src:url('${FONT("Amiri-Bold.ttf")}');font-weight:700}
@font-face{font-family:Ruqaa;src:url('${FONT("ArefRuqaa-Bold.ttf")}');font-weight:700}
@font-face{font-family:Plex;src:url('${FONT("IBMPlexSansArabic-Regular.ttf")}');font-weight:400}
@font-face{font-family:Plex;src:url('${FONT("IBMPlexSansArabic-SemiBold.ttf")}');font-weight:600}
@font-face{font-family:Plex;src:url('${FONT("IBMPlexSansArabic-Bold.ttf")}');font-weight:700}
*{box-sizing:border-box}body{margin:0}
.post{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:Plex,sans-serif;display:flex;flex-direction:column;font-size:calc(32px*var(--k,1))}
.dot{position:absolute;border-radius:50%}
.head{position:relative;padding:72px 80px 0;display:flex;flex-direction:column;gap:14px}
.chips{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.chip{border-radius:999px;padding:8px 24px;font-size:28px;font-weight:700}
h1{margin:6px 0 0;font-family:Ruqaa,Amiri,serif;font-size:calc(80px*var(--k,1));line-height:1.3;font-weight:700}
.sub{margin:0;font-size:30px;font-weight:600}
.body{position:relative;margin:36px 80px 0;display:flex;flex-direction:column;gap:18px}
.card{border-radius:32px;padding:34px 40px}
.verse{font-family:Amiri,serif;font-weight:700;font-size:calc(54px*var(--k,1));line-height:1.65;margin:0}
.opt{background:#fff;color:#16221E;border-radius:26px;padding:20px 28px;display:flex;align-items:center;gap:22px;font-size:calc(34px*var(--k,1));font-weight:600;line-height:1.45}
.opt .l{flex:none;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700}
.opt.ok{outline:6px solid #1F6B4D}
.spacer{flex-grow:1}
.cta{position:relative;margin:0 80px 40px;align-self:flex-start;border-radius:999px;padding:14px 32px;font-size:29px;font-weight:700}
.foot{position:relative;background:#16221E;color:#fff;padding:28px 80px;display:flex;justify-content:space-between;align-items:center;gap:20px}
.foot b{font-family:Ruqaa,Amiri,serif;font-size:38px;color:#FFD27A;font-weight:700}
.foot span{font-size:26px;font-weight:600;direction:ltr}
p{margin:0}
`;
const IGH = "@maraya_aldad";
const foot = `<div class="foot"><b>${NAME}</b><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span>${LINK}</span><span style="display:flex;align-items:center;gap:8px;color:#FFD27A"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFD27A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.4" cy="6.6" r="0.6" fill="#FFD27A"/></svg>${IGH}</span></div></div>`;
const cta = (bg, fg, t = "احفظ المنشور للمراجعة، وشاركه مع زملائك") => `<div class="cta" style="background:${bg};color:${fg}">${t}</div>`;

// ---------- القوالب ----------
function tVerse(v) {
  return `<div class="post" style="background:#FFFDF7;color:#16221E">
  <div class="dot" style="left:-120px;top:-120px;width:300px;height:300px;background:#FCE9C8"></div>
  <div class="head"><div class="chips"><span class="chip" style="background:#0E7C86;color:#fff">بيت وشرح</span><span class="chip" style="background:#E1EDE5;color:#1F6B4D">${esc(v.c)}</span></div>
   <h1 style="color:#0E7C86">${esc(v.poem)}</h1><p class="sub" style="color:#4A5A54">${esc(v.poet)} · البيت ${AR(v.n)}</p></div>
  <div class="body">
   <div class="card" style="background:#0E7C86;color:#fff;display:flex;flex-direction:column;gap:14px"><p class="verse" style="text-align:right">${esc(v.s)}</p><p class="verse" style="text-align:left;color:#FFD27A">${esc(v.a)}</p></div>
   <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px"><b style="font-size:34px;color:#1F6B4D">الشرح</b><p style="font-size:calc(34px*var(--k,1));line-height:1.75">${esc(v.e)}</p></div>
  </div><div class="spacer"></div>${cta("#0E7C86", "#fff")}${foot}</div>`;
}
function tVocab(g) {
  const rows = g.words.map(w => `<div style="background:#FFFDF7;color:#16221E;border-radius:30px;padding:24px 34px;display:flex;align-items:center;gap:28px">
   <div style="flex:none;width:300px;display:flex;flex-direction:column;gap:10px"><b style="font-family:Amiri,serif;font-size:calc(52px*var(--k,1));line-height:1.5;color:#7A4C9E">${esc(w.w)}</b>${w.r ? `<span style="font-size:24px;color:#5C6B65">الجذر: ${esc(w.r)}</span>` : ""}</div>
   <p style="font-size:calc(33px*var(--k,1));font-weight:600;line-height:1.5">${esc(w.m.replace(/\.$/, ""))}</p></div>`).join("");
  return `<div class="post" style="background:#7A4C9E;color:#fff">
  <div class="dot" style="left:-140px;bottom:60px;width:340px;height:340px;background:#8E62B2"></div>
  <div class="head"><div class="chips"><span class="chip" style="background:#fff;color:#7A4C9E">كلمة ومعنى</span><span class="chip" style="background:#5E3A7D">${esc(g.c)}</span></div>
   <h1 style="color:#FFD27A">من معجم «${esc(g.lesson)}»</h1><p class="sub" style="color:#E6DAF0">أربع كلمات من الدرس بجذورها ومعانيها</p></div>
  <div class="body" style="gap:16px">${rows}</div><div class="spacer"></div>${cta("#FFFDF7", "#5E3A7D")}${foot}</div>`;
}
function tQuestion({ kind, color, dark, soft, chipText, c, meta, title, q, o, quote }) {
  const opts = o.map((x, i) => `<div class="opt"><span class="l" style="background:${soft};color:${dark}">${LET[i]}</span><span>${esc(x)}</span></div>`).join("");
  return `<div class="post" style="background:${color};color:#fff">
  <div class="dot" style="left:-130px;top:-130px;width:330px;height:330px;background:rgba(255,255,255,.14)"></div>
  <div class="head"><div class="chips"><span class="chip" style="background:#fff;color:${dark}">${chipText}</span><span class="chip" style="background:${dark}">${esc(c)}</span></div>
   ${meta ? `<p class="sub" style="color:rgba(255,255,255,.88)">${esc(meta)}</p>` : ""}<h1 style="color:#fff">${title}</h1></div>
  <div class="body">
   <div class="card" style="background:#FFFDF7;color:#16221E;display:flex;flex-direction:column;gap:12px">${quote ? `<p class="verse" style="color:${dark};text-align:center">${esc(quote)}</p>` : ""}<p style="font-size:calc(36px*var(--k,1));font-weight:600;line-height:1.6">${esc(q)}</p></div>
   <div style="display:flex;flex-direction:column;gap:14px">${opts}</div>
  </div><div class="spacer"></div>${cta("#fff", dark, "اكتب إجابتك في التعليقات، ثم اسحب لترى الإجابة ←")}${foot}</div>`;
}
function tAnswer({ color, dark, chipText, c, q, o, a, e, quote }) {
  return `<div class="post" style="background:#FFFDF7;color:#16221E">
  <div class="head"><div class="chips"><span class="chip" style="background:${color};color:#fff">الإجابة</span><span class="chip" style="background:#F1F1EC;color:${dark}">${esc(c)} · ${chipText}</span></div>
   <h1 style="color:${dark};font-family:Amiri,serif;line-height:1.5">(${LET[a]}) ${esc(o[a])}</h1></div>
  <div class="body">
   <div class="card" style="background:${dark};color:#fff;display:flex;flex-direction:column;gap:12px">${quote ? `<p class="verse" style="text-align:center;color:#FFD27A">${esc(quote)}</p>` : ""}<p style="font-size:calc(32px*var(--k,1));line-height:1.6;opacity:.95">${esc(q)}</p></div>
   ${e ? `<div style="border:3px solid ${color};border-radius:28px;padding:26px 32px;display:flex;flex-direction:column;gap:8px"><b style="font-size:32px;color:${dark}">التعليل</b><p style="font-size:calc(32px*var(--k,1));line-height:1.7">${esc(e)}</p></div>` : ""}
  </div><div class="spacer"></div>${cta(color, "#fff", "هل أصبت؟ شارك المنشور مع زملائك")}${foot}</div>`;
}

// ---------- اختيار منشورات اليوم ----------
function buildDay(dateStr) {
  const day = Math.round((Date.parse(dateStr + "T00:00:00Z") - START) / 86400e3);
  if (day < 0) throw new Error("التاريخ قبل بداية السلسلة");
  const posts = [];
  // ١) بيت وشرح
  const v = pick(BANK.verses, 11, day);
  posts.push({ slug: "1-بيت-وشرح", pages: [tVerse(v)], caption: `بيت وشرح من «${v.poem}» ${LI(v.poet)} (${v.c}):\n${v.s} ... ${v.a}\n\n${clean(v.e)}` });
  // ٢) كلمة ومعنى
  const g = pick(BANK.vocab, 23, day);
  posts.push({ slug: "2-كلمة-ومعنى", pages: [tVocab(g)], caption: `كلمة ومعنى من درس «${g.lesson}» (${g.c}):\n` + g.words.map(w => `• ${w.w}: ${w.m}`).join("\n") });
  // ٣) سؤال من الدرس
  const qz = pick(BANK.quiz, 37, day), sq = shuffleOpts(qz.o, qz.a, day * 3 + 1);
  const st3 = { color: "#1F6B4D", dark: "#123F2D", soft: "#E1EDE5", chipText: "سؤال من الدرس", c: qz.c };
  posts.push({ slug: "3-سؤال-من-الدرس", pages: [tQuestion({ ...st3, meta: `درس «${qz.lesson}»`, title: "اختبر فهمك", q: qz.q, o: sq.o }), tAnswer({ ...st3, q: qz.q, o: sq.o, a: sq.a, e: qz.e })], caption: `سؤال من درس «${qz.lesson}» (${qz.c}):\n${qz.q}\n` + sq.o.map((x, i) => `${LET[i]}) ${x}`).join("\n") + `\n\nاكتب إجابتك في التعليقات، والإجابة في الشريحة الثانية.` });
  // ٤) سؤال من الامتحان النهائي
  const f = pick(BANK.finals, 53, day), sf = shuffleOpts(f.o, 0, day * 5 + 2);
  const st4 = { color: "#D9573B", dark: "#A83A22", soft: "#FBE5DF", chipText: "سؤال من الامتحان النهائي", c: f.c };
  posts.push({ slug: "4-سؤال-من-الامتحان-النهائي", pages: [tQuestion({ ...st4, meta: `${f.exam ? "امتحان " + f.exam + " · " : ""}${f.topic}`, title: "هل تعرف الإجابة؟", q: f.q, o: sf.o }), tAnswer({ ...st4, q: f.q, o: sf.o, a: sf.a, e: f.e || "الإجابة النموذجية من مفتاح تصحيح الامتحان." })], caption: `سؤال من الامتحانات النهائية (${f.c}${f.exam ? " · " + f.exam : ""}):\n${f.q}\n` + sf.o.map((x, i) => `${LET[i]}) ${x}`).join("\n") + `\n\nاكتب إجابتك في التعليقات، والإجابة في الشريحة الثانية.` });
  // ٥) أكمل البيت
  const pool = BANK.verses.filter(x => x.others && x.others.length >= 3);
  const cv = pick(pool, 71, day);
  const wrong = shuffled(cv.others.filter(x => x !== cv.a), day * 7 + 3).slice(0, 2);
  const sc = shuffleOpts([cv.a, ...wrong], 0, day * 11 + 4);
  const st5 = { color: "#B5701A", dark: "#8A5510", soft: "#FCF0D4", chipText: "أكمل البيت", c: cv.c };
  posts.push({ slug: "5-أكمل-البيت", pages: [tQuestion({ ...st5, meta: `«${cv.poem}» · ${cv.poet}`, title: "أكمل البيت", quote: cv.s + " ...", q: "اختر الشطر الثاني الصحيح:", o: sc.o }), tAnswer({ ...st5, quote: `${cv.s} ... ${cv.a}`, q: `من «${cv.poem}» ${LI(cv.poet)}، البيت ${AR(cv.n)}`, o: sc.o, a: sc.a, e: cv.e })], caption: `أكمل البيت من «${cv.poem}» ${LI(cv.poet)} (${cv.c}):\n${cv.s} ...\n` + sc.o.map((x, i) => `${LET[i]}) ${x}`).join("\n") + `\n\nالإجابة في الشريحة الثانية.` });
  return posts;
}

const TAGS = "#مرايا_الضاد #اللغة_العربية #البحرين #المرحلة_الثانوية #التعلم_الذاتي";

async function generate(date, outRoot) {
  const out = path.join(outRoot, date);
  fs.mkdirSync(out, { recursive: true });
  const posts = buildDay(date);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  const files = [], meta = [];
  for (const p of posts) {
    const pf = [];
    for (let i = 0; i < p.pages.length; i++) {
      let k = 1.3;
      for (;;) {
        await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${p.pages[i]}</body></html>`, { waitUntil: "load" });
        await page.evaluate(k => { document.querySelector(".post").style.setProperty("--k", k); }, k);
        await page.evaluate(() => document.fonts.ready);
        const over = await page.evaluate(() => { const el = document.querySelector(".post"), sp = el.querySelector(".spacer"); return !sp || sp.getBoundingClientRect().height < 90; });
        if (!over || k <= 0.62) break;
        k = Math.round((k - 0.06) * 100) / 100;
      }
      const name = `${p.slug}${p.pages.length > 1 ? "-" + (i + 1) : ""}.png`;
      await (await page.$(".post")).screenshot({ path: path.join(out, name) });
      files.push(name); pf.push(name);
    }
    meta.push({ slug: p.slug, title: p.slug.replace(/^\d-/, "").replace(/-/g, " "), files: pf, caption: `${p.caption}\n\nالمزيد على المنصة: ${LINK}\nتابعنا: ${IGH}\n${TAGS}` });
  }
  await browser.close();
  const cap = meta.map((m, i) => `===== المنشور ${AR(i + 1)}: ${m.slug} =====\n${m.caption}\n`).join("\n");
  fs.writeFileSync(path.join(out, "نصوص-المنشورات.txt"), cap, "utf8");
  fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify({ date, posts: meta }), "utf8");
  return { date, out, files: files.concat(["نصوص-المنشورات.txt"]) };
}
async function main() {
  const date = process.argv[2] || todayBahrain();
  const outRoot = process.argv[3] || path.join(process.cwd(), "ig-out");
  console.log(JSON.stringify(await generate(date, outRoot)));
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { buildDay, generate, todayBahrain };
