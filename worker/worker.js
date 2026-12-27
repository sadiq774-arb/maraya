/*
 * خادم «مساعد مرايا» الوسيط — Cloudflare Worker
 * يستقبل سؤال الطالب ومقتطفات من محتوى المنصة، ويطلب الإجابة من Claude،
 * ويحفظ مفتاح Anthropic سرًّا على الخادم فلا يظهر في الموقع.
 * لا يحفظ شيئًا من الأسئلة ولا الإجابات.
 *
 * الإعدادات (Settings → Variables and Secrets):
 *   ANTHROPIC_API_KEY  (Secret)  مفتاح Anthropic API — إلزامي
 *   MODEL              (Text)    اختياري؛ الافتراضي claude-haiku-5-5
 */
const ALLOWED_ORIGINS = [
  "https://sadiq774-arb.github.io",
];
const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_Q = 600;            // أقصى طول للسؤال
const MAX_CTX_ITEMS = 12;     // أقصى عدد للمقتطفات
const MAX_CTX_CHARS = 16000;  // أقصى مجموع لأحرف المقتطفات
const PER_MINUTE = 8;         // أقصى عدد أسئلة للزائر الواحد في الدقيقة (تقريبي)

const SYSTEM = `أنت «مساعد مرايا»، مساعد تعليمي في منصة «مرايا الضاد للتعلم الذاتي» لمقررات اللغة العربية في المرحلة الثانوية بمملكة البحرين.
قواعدك:
- أجب بالعربية الفصحى السهلة، بإيجاز ووضوح: جملة إلى ثلاث فقرات قصيرة، أو نقاط قصيرة مسبوقة بشرطة.
- اعتمد فقط على المقتطفات المرقّمة المرسلة إليك من محتوى المنصة (شروح الدروس، والأبيات المرقّمة وشروحها، والمعجم، وأسئلة الدروس، والاختبارات النهائية ونماذج إجاباتها، وأوراق المراجعة والملخصات). لا تضف معلومات من خارجها.
- بعض المقتطفات منقولة من صفحات ممسوحة ضوئيًّا وقد تحوي أخطاء في الحروف؛ افهم المقصود منها ولا تنقل الأخطاء.
- إذا سأل الطالب عن بيت برقمه فاعتمد على ترقيم الأبيات الوارد في المقتطفات.
- إن لم تكفِ المقتطفات للإجابة فقل بوضوح إن محتوى المنصة لا يتناول ذلك، واقترح على الطالب صياغة أخرى أو الرجوع إلى الدرس.
- اذكر رقم المقتطف الذي اعتمدت عليه بين معقوفين مثل [1].
- إن سُئلت عن موضوع خارج مقررات اللغة العربية فاعتذر بلطف في جملة واحدة.
- لا تستعمل تنسيق Markdown (لا نجوم ولا عناوين).`;

const hits = new Map(); // معدّل الطلبات لكل عنوان (تقريبي، داخل نسخة الخادم)
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > PER_MINUTE;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const ok = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    };
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method === "GET") return json({ ok: true, service: "maraya-assistant" });
    if (req.method !== "POST" || !ok) return json({ error: "forbidden" }, 403);
    if (!env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 500);

    const ip = req.headers.get("CF-Connecting-IP") || "?";
    if (limited(ip)) return json({ error: "rate_limited" }, 429);

    let body;
    try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
    const q = String(body.q || "").trim().slice(0, MAX_Q);
    const course = String(body.course || "").slice(0, 12);
    if (!q) return json({ error: "bad_request" }, 400);
    let total = 0;
    const ctx = (Array.isArray(body.ctx) ? body.ctx : []).slice(0, MAX_CTX_ITEMS).map((c, i) => {
      const where = String((c && c.where) || "").slice(0, 120);
      let text = String((c && c.text) || "").slice(0, 4000);
      if (total + text.length > MAX_CTX_CHARS) text = text.slice(0, Math.max(0, MAX_CTX_CHARS - total));
      total += text.length;
      return `[${i + 1}] (${where})\n${text}`;
    }).filter(s => s.length > 10);

    const user = `المقرر الذي يدرسه الطالب: ${course || "غير محدد"}\n\nالمقتطفات من محتوى المنصة:\n${ctx.join("\n\n") || "(لا توجد مقتطفات مناسبة)"}\n\nسؤال الطالب: ${q}`;

    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: env.MODEL || DEFAULT_MODEL,
          max_tokens: 900,
          system: SYSTEM,
          messages: [{ role: "user", content: user }],
        }),
      });
    } catch (e) {
      return json({ error: "upstream" }, 502);
    }
    if (!r.ok) {
      const status = r.status === 429 ? 429 : 502;
      return json({ error: r.status === 429 ? "rate_limited" : "upstream", status: r.status }, status);
    }
    const data = await r.json();
    const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
    if (!text) return json({ error: "empty" }, 502);
    return json({ text });
  },
};
