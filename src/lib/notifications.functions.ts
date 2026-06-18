import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const registerPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { endpoint: string; p256dh: string; auth: string; userAgent?: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("push_subscriptions").upsert(
      {
        user_id: context.userId,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        user_agent: data.userAgent ?? null,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unregisterPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { endpoint: string }) => d)
  .handler(async ({ data, context }) => {
    await context.supabase.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    return { ok: true };
  });

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("notifications")
      .select("id,title,body,url,category,read_at,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id?: string; all?: boolean }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (data.id) q = q.eq("id", data.id);
    await q;
    return { ok: true };
  });

export const sendNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      targetUserIds?: string[];
      targetRole?: "nurse" | "admin" | "patient";
      title: string;
      body: string;
      url?: string;
      category?: string;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    const { data: isStaff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!isStaff) throw new Error("Forbidden");
    if (!data.title?.trim() || !data.body?.trim()) throw new Error("Title and body required");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let userIds = [...(data.targetUserIds ?? [])];
    if (data.targetRole) {
      const { data: rows } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("role", data.targetRole);
      userIds = userIds.concat((rows ?? []).map((r: { user_id: string }) => r.user_id));
    }
    userIds = Array.from(new Set(userIds.filter(Boolean)));
    if (userIds.length === 0) return { sent: 0, pushed: 0 };

    const rows = userIds.map((uid) => ({
      user_id: uid,
      title: data.title,
      body: data.body,
      url: data.url ?? null,
      category: data.category ?? "general",
    }));
    const { error: insErr } = await supabaseAdmin.from("notifications").insert(rows);
    if (insErr) throw new Error(insErr.message);

    let pushed = 0;
    try {
      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("endpoint,p256dh,auth")
        .in("user_id", userIds);
      if (subs && subs.length > 0) {
        const webpushMod = await import("web-push");
        const webpush = (webpushMod as any).default ?? webpushMod;
        webpush.setVapidDetails(
          process.env.VAPID_SUBJECT!,
          process.env.VAPID_PUBLIC_KEY!,
          process.env.VAPID_PRIVATE_KEY!,
        );
        const payload = JSON.stringify({
          title: data.title,
          body: data.body,
          url: data.url ?? "/",
        });
        const results = await Promise.allSettled(
          subs.map((s: { endpoint: string; p256dh: string; auth: string }) =>
            webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
            ),
          ),
        );
        const expired: string[] = [];
        results.forEach((r, i) => {
          if (r.status === "fulfilled") pushed++;
          else {
            const err = r.reason as { statusCode?: number };
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              expired.push(subs[i].endpoint);
            }
          }
        });
        if (expired.length) {
          await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", expired);
        }
      }
    } catch (e) {
      console.error("Push delivery error:", e);
    }

    return { sent: userIds.length, pushed };
  });
