// Admin-only LINE actions: reply to a customer (push), check setup status, send a test alert.
import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN = Deno.env.get("LINE_CHANNEL_TOKEN") ?? "";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ORIGINS = ["https://artofchopper-admin.pages.dev", "http://localhost:8768"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  const ok = ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.artofchopper-admin\.pages\.dev$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
const line = (path: string, body?: unknown) => fetch(`https://api.line.me${path}`, {
  method: body ? "POST" : "GET",
  headers: { Authorization: `Bearer ${TOKEN}`, ...(body ? { "Content-Type": "application/json" } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

Deno.serve(async (req) => {
  const h = { ...cors(req), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: h });
  try {
    const user = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const adm = await user.rpc("is_admin");
    if (adm.error || adm.data !== true) return out({ error: "not allowed" }, 403);
    const { action, uid, text } = await req.json().catch(() => ({}));

    if (action === "status") {
      const r: Record<string, unknown> = { secret: !!Deno.env.get("LINE_CHANNEL_SECRET"), token: !!TOKEN };
      if (TOKEN) {
        const [bi, q, c] = await Promise.all([line("/v2/bot/info"), line("/v2/bot/message/quota"), line("/v2/bot/message/quota/consumption")]);
        r.bot = bi.ok ? await bi.json() : null;
        r.tokenOk = bi.ok;
        r.quota = q.ok ? await q.json() : null;
        r.used = c.ok ? (await c.json()).totalUsage : null;
      }
      const n = await sb.from("line_users").select("uid", { count: "exact", head: true }).eq("notify", true);
      r.notifyCount = n.count ?? 0;
      return out(r);
    }

    if (!TOKEN) return out({ error: "ยังไม่ได้ใส่ LINE_CHANNEL_TOKEN" }, 400);

    if (action === "send") {
      const t = String(text ?? "").trim().slice(0, 4900);
      if (!uid || !t) return out({ error: "ไม่มีข้อความ" }, 400);
      const r = await line("/v2/bot/message/push", { to: uid, messages: [{ type: "text", text: t }] });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        const msg = r.status === 429 ? "โควตาข้อความของ LINE OA เดือนนี้หมดแล้ว ตอบผ่านแอป LINE OA แทนได้" : (e.message ?? `LINE ตอบกลับ ${r.status}`);
        return out({ error: msg }, 400);
      }
      await sb.from("line_msgs").insert({ uid, dir: "out", kind: "text", body: t });
      await sb.rpc("line_bump", { p_uid: uid, p_text: "คุณ: " + t, p_in: false });
      return out({ ok: true });
    }

    if (action === "test") {
      const { data } = await sb.from("line_users").select("uid").eq("notify", true);
      const to = (data ?? []).map((x) => x.uid);
      if (!to.length) return out({ error: "ยังไม่ได้เลือกบัญชี LINE ที่จะรับแจ้งเตือน" }, 400);
      const r = await line("/v2/bot/message/multicast", { to, messages: [{ type: "text", text: "ทดสอบแจ้งเตือนจากหลังบ้าน Art of Chopper\nต่อไปถ้ามีออเดอร์ใหม่หรือลูกค้าแนบสลิป จะส่งมาที่นี่" }] });
      return r.ok ? out({ ok: true }) : out({ error: `LINE ตอบกลับ ${r.status}` }, 400);
    }
    return out({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return out({ error: "ระบบขัดข้อง ลองใหม่อีกครั้ง" }, 500);
  }
});
