export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "طريقة الطلب غير مدعومة" }), {
      status: 405, headers: { "content-type": "application/json; charset=utf-8" }
    });
  }
  const key = Netlify.env.get("OPENAI_API_KEY");
  if (!key) {
    return new Response(JSON.stringify({ error: "مفتاح OPENAI_API_KEY غير مضبوط في إعدادات Netlify." }), {
      status: 500, headers: { "content-type": "application/json; charset=utf-8" }
    });
  }
  let body;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "صيغة الطلب غير صحيحة" }), { status: 400 });
  }
  const question = String(body.question || "").trim().slice(0, 5000);
  const subject = String(body.subject || "عام").slice(0, 80);
  const style = String(body.style || "شرح مبسط").slice(0, 80);
  if (!question) return new Response(JSON.stringify({ error: "اكتب سؤالاً أولاً." }), { status: 400 });
  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Netlify.env.get("OPENAI_MODEL") || "gpt-4.1-mini",
        instructions: "أنت رفيق دراسي لطالب السادس العلمي في العراق. أجب باللغة العربية الواضحة ويفضل اللهجة العراقية اللطيفة. اشرح بدقة وبشكل مناسب للمنهج. لا تختلق نص سؤال وزاري رسمي أو مصدر. في الحلول الرياضية والعلمية اكتب الخطوات والمعادلات بوضوح. إذا كانت المعطيات ناقصة اطلب توضيحها. أنت مساعد تعليمي وليس بديلاً عن المدرس.",
        input: `المادة: ${subject}\nنوع المساعدة: ${style}\nسؤال الطالب: ${question}`
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      const msg = data?.error?.message || "فشل طلب الذكاء الاصطناعي";
      return new Response(JSON.stringify({ error: msg }), {
        status: upstream.status, headers: { "content-type": "application/json; charset=utf-8" }
      });
    }
    const answer = (data.output || []).flatMap(item => item.content || [])
      .filter(part => part.type === "output_text").map(part => part.text).join("\n").trim();
    return new Response(JSON.stringify({ answer: answer || "لم أستطع إنشاء جواب هذه المرة." }), {
      status: 200, headers: { "content-type": "application/json; charset=utf-8" }
    });
  } catch {
    return new Response(JSON.stringify({ error: "تعذر الوصول إلى خدمة الذكاء الاصطناعي. حاول لاحقاً." }), {
      status: 502, headers: { "content-type": "application/json; charset=utf-8" }
    });
  }
};
