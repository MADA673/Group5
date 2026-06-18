import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Check, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  listMyNotifications,
  markNotificationRead,
} from "@/lib/notifications.functions";
import { enablePush, pushSupported } from "@/lib/push-client";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

type Notif = {
  id: string;
  title: string;
  body: string;
  url: string | null;
  category: string;
  read_at: string | null;
  created_at: string;
};

export function NotificationBell() {
  const list = useServerFn(listMyNotifications);
  const mark = useServerFn(markNotificationRead);
  const qc = useQueryClient();
  const [enabling, setEnabling] = useState(false);

  const { data } = useQuery({
    queryKey: ["my-notifications"],
    queryFn: () => list(),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const items = (data?.items ?? []) as Notif[];
  const unread = items.filter((i) => !i.read_at).length;

  const canEnable =
    pushSupported() &&
    typeof Notification !== "undefined" &&
    Notification.permission === "default";
  const blocked =
    pushSupported() &&
    typeof Notification !== "undefined" &&
    Notification.permission === "denied";

  async function handleEnable() {
    setEnabling(true);
    const res = await enablePush();
    setEnabling(false);
    if (res.ok) toast.success("Push notifications enabled");
    else toast.error(res.reason || "Could not enable push");
  }

  async function markAll() {
    await mark({ data: { all: true } });
    qc.invalidateQueries({ queryKey: ["my-notifications"] });
  }

  async function markOne(n: Notif) {
    if (!n.read_at) {
      await mark({ data: { id: n.id } });
      qc.invalidateQueries({ queryKey: ["my-notifications"] });
    }
    if (n.url) window.location.assign(n.url);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          {unread > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] font-semibold rounded-full px-1.5 min-w-[18px] h-[18px] flex items-center justify-center">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <Button variant="ghost" size="sm" onClick={markAll} className="h-7 text-xs">
              <Check className="h-3 w-3 mr-1" /> Mark all read
            </Button>
          )}
        </div>

        {canEnable && (
          <div className="px-3 py-2 border-b bg-accent/5">
            <p className="text-xs text-muted-foreground mb-2">
              Get alerts even when this tab is closed.
            </p>
            <Button size="sm" className="w-full" onClick={handleEnable} disabled={enabling}>
              {enabling ? "Enabling…" : "Enable push notifications"}
            </Button>
          </div>
        )}
        {blocked && (
          <div className="px-3 py-2 border-b bg-destructive/5 flex items-start gap-2">
            <BellOff className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              Push is blocked. Enable notifications for this site in your browser settings.
            </p>
          </div>
        )}

        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground px-3 py-6 text-center">
              No notifications yet
            </p>
          ) : (
            items.map((n) => (
              <button
                key={n.id}
                onClick={() => markOne(n)}
                className={`w-full text-left px-3 py-2 border-b last:border-b-0 hover:bg-muted/40 transition-colors ${
                  n.read_at ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium truncate">{n.title}</p>
                  <span className="text-[10px] text-muted-foreground shrink-0 whitespace-nowrap">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
