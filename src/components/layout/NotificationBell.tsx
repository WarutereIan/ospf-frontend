import { useEffect } from "react";
import { Link } from "react-router-dom";
import { IconBell } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { useNotification } from "@/contexts/NotificationContext";
import { PATHS } from "@/lib/navigation";
import { useAuth } from "@/contexts/AuthContext";

let fetchedFor: string | null = null;

/** Bell link to the notifications page, with the unread count. */
export function NotificationBell({ className }: { className?: string }) {
  const t = useT();
  const { unreadCount, fetchNotifications } = useNotification();
  const { userId } = useAuth();

  useEffect(() => {
    // One small request per signed-in user for the badge; the page refreshes the list.
    if (!userId || fetchedFor === userId) return;
    fetchedFor = userId;
    fetchNotifications({ limit: 20 }).catch(() => {
      fetchedFor = null;
    });
  }, [fetchNotifications, userId]);

  const shown = unreadCount > 9 ? "9+" : String(unreadCount);
  return (
    <Link
      to={PATHS.notifications}
      aria-label={t("common.shell.notificationsUnread", { count: unreadCount, shown })}
      className={cn("relative flex size-12 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-muted", className)}
    >
      <IconBell aria-hidden="true" className="size-6" />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-sm leading-5 font-bold text-destructive-foreground"
        >
          {shown}
        </span>
      )}
    </Link>
  );
}
