/* يولّد منشورات اليوم داخل ig/posts/<التاريخ>/ ويحدّث ig/posts/index.json، ويحتفظ بآخر ٢١ يومًا. */
const fs = require("fs"), path = require("path");
const { generate, todayBahrain } = require("./gen.js");
const KEEP = 21;
(async () => {
  const root = path.join(__dirname, "posts");
  fs.mkdirSync(root, { recursive: true });
  const date = process.argv[2] || todayBahrain();
  if (!fs.existsSync(path.join(root, date, "meta.json"))) await generate(date, root);
  const dates = fs.readdirSync(root).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && fs.existsSync(path.join(root, d, "meta.json"))).sort().reverse();
  for (const old of dates.slice(KEEP)) fs.rmSync(path.join(root, old), { recursive: true, force: true });
  fs.writeFileSync(path.join(root, "index.json"), JSON.stringify({ updated: new Date().toISOString(), dates: dates.slice(0, KEEP) }));
  console.log("published", date, "| kept", Math.min(dates.length, KEEP));
})().catch(e => { console.error(e); process.exit(1); });
