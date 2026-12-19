// Called by a database trigger when an order is placed or a slip is attached.
// It re-reads the order itself, so a caller can only trigger alerts that are real and not yet sent.
import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN = Deno.env.get("LINE_CHANNEL_TOKEN") ?? "";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TYPE: Record<string, string> = { half: "หมวกกะลา", classic: "หมวกคลาสสิก", bag: "กระเป๋าหนังข้างรถ", wallet: "กระเป๋าเงิน" };
const nf = (n: number) => Number(n || 0).toLocaleString("en-US");

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST" || !TOKEN) return new Response("skip");
    const { order } = await req.json().catch(() => ({}));
    if (typeof order !== "string" || order.length > 40) return new Response("bad", { status: 400 });
    const { data: o } = await sb.from("orders").select("id,created_at,state,items,total,customer,line_noted").eq("id", order).maybeSingle();
    if (!o) return new Response("no order");
    const noted: string[] = o.line_noted ?? [];
    let ev = "";
    if (o.state === "verifying" && !noted.includes("slip")) ev = "slip";
    else if (!noted.includes("new") && Date.now() - new Date(o.created_at).getTime() < 15 * 60000) ev = "new";
    if (!ev) return new Response("nothing to send");
    const { data: us } = await sb.from("line_users").select("uid").eq("notify", true);
    const to = (us ?? []).map((u) => u.uid);
    await sb.from("orders").update({ line_noted: [...noted, ev] }).eq("id", o.id);
    if (!to.length) return new Response("no recipients");
    const c = o.customer ?? {};
    const items = (o.items ?? []).map((i: any) => `• ${i.id} ${TYPE[i.type] ?? ""}`.trim()).join("\n");
    const text = (ev === "new" ? `ออเดอร์ใหม่ ${o.id}` : `ลูกค้าแนบสลิปแล้ว ${o.id}\nรอตรวจยอดเงิน`) +
      `\n${items}\nยอด ${nf(o.total)} บาท\nลูกค้า ${[c.first, c.last].filter(Boolean).join(" ")} ${c.phone ?? ""}`.trimEnd() +
      `\n\nดูในหลังบ้าน https://artofchopper-admin.pages.dev`;
    const r = await fetch("https://api.line.me/v2/bot/message/multicast", {
      method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ to, messages: [{ type: "text", text: text.slice(0, 4900) }] }),
    });
    if (!r.ok) console.error("LINE push failed", r.status, await r.text());
    return new Response(r.ok ? "sent" : "failed");
  } catch (e) { console.error(e); return new Response("error", { status: 500 }); }
});
