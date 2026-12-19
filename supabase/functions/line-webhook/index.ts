// LINE OA webhook: stores customer messages so they show in the admin "แชต LINE" tab.
import { createClient } from "npm:@supabase/supabase-js@2";

const SECRET = Deno.env.get("LINE_CHANNEL_SECRET") ?? "";
const TOKEN = Deno.env.get("LINE_CHANNEL_TOKEN") ?? "";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = new TextEncoder();

async function sign(body: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(body)));
  let b = ""; for (const c of s) b += String.fromCharCode(c);
  return btoa(b);
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function ensureUser(uid: string) {
  const { data } = await sb.from("line_users").select("uid,updated,name").eq("uid", uid).maybeSingle();
  const stale = !data || !data.name || Date.now() - new Date(data.updated).getTime() > 86400000;
  let name = data?.name ?? null, pic: string | null = null;
  if (stale && TOKEN) {
    try {
      const r = await fetch(`https://api.line.me/v2/bot/profile/${encodeURIComponent(uid)}`, { headers: { Authorization: `Bearer ${TOKEN}` } });
      if (r.ok) { const p = await r.json(); name = p.displayName ?? name; pic = p.pictureUrl ?? null; }
    } catch (_) { /* profile is optional */ }
  }
  if (!data) await sb.from("line_users").insert({ uid, name, pic });
  else if (stale) await sb.from("line_users").update({ name, ...(pic ? { pic } : {}), updated: new Date().toISOString() }).eq("uid", uid);
}

async function saveImage(uid: string, msgId: string): Promise<string | null> {
  if (!TOKEN) return null;
  try {
    const r = await fetch(`https://api-data.line.me/v2/bot/message/${msgId}/content`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") ?? "image/jpeg";
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 10_000_000) return null;
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const path = `${uid}/${msgId}.${ext}`;
    const up = await sb.storage.from("line").upload(path, buf, { contentType: type, upsert: true });
    return up.error ? null : path;
  } catch (_) { return null; }
}

async function handle(e: any) {
  const uid = e?.source?.type === "user" ? e.source.userId : null;
  if (!uid) return;
  await ensureUser(uid);
  let kind = "text", body = "", media: string | null = null, lineId: string | null = null;
  if (e.type === "message") {
    const m = e.message; lineId = m.id; kind = m.type;
    if (m.type === "text") body = String(m.text ?? "");
    else if (m.type === "image") { body = "[รูปภาพ]"; if (m.contentProvider?.type !== "external") media = await saveImage(uid, m.id); }
    else if (m.type === "sticker") body = "[สติกเกอร์]";
    else if (m.type === "location") body = `[ตำแหน่ง] ${m.title ?? ""} ${m.address ?? ""}`.trim();
    else if (m.type === "video") body = "[วิดีโอ] เปิดดูในแอป LINE OA";
    else if (m.type === "audio") body = "[ข้อความเสียง] เปิดฟังในแอป LINE OA";
    else if (m.type === "file") body = `[ไฟล์] ${m.fileName ?? ""}`.trim();
    else body = `[${m.type}]`;
  } else if (e.type === "follow") { kind = "follow"; body = "เพิ่มร้านเป็นเพื่อน"; await sb.from("line_users").update({ followed: true }).eq("uid", uid); }
  else if (e.type === "unfollow") { kind = "unfollow"; body = "บล็อกหรือลบร้านออกจากเพื่อน"; await sb.from("line_users").update({ followed: false }).eq("uid", uid); }
  else return;
  const ins = await sb.from("line_msgs").insert({ uid, dir: "in", kind, body: body.slice(0, 5000), media, line_id: lineId, ts: new Date(e.timestamp ?? Date.now()).toISOString() });
  if (ins.error) { if (ins.error.code === "23505") return; throw ins.error; } // redelivered event
  if (e.type !== "unfollow") await sb.rpc("line_bump", { p_uid: uid, p_text: body, p_in: true });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  if (!SECRET) return new Response("LINE_CHANNEL_SECRET not set", { status: 500 });
  const raw = await req.text();
  if (!same(req.headers.get("x-line-signature") ?? "", await sign(raw))) return new Response("bad signature", { status: 401 });
  let events: any[] = [];
  try { events = JSON.parse(raw).events ?? []; } catch (_) { return new Response("bad json", { status: 400 }); }
  for (const e of events) { try { await handle(e); } catch (err) { console.error("event failed", err); } }
  return new Response("ok");
});
