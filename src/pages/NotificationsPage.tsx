import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconBell, IconChecks } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useFormat, useT } from "@/i18n";
import { useNotification } from "@/contexts/NotificationContext";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { notificationHref } from "@/lib/notification-links";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";

/**
 * The notifications list behind the top-bar bell (GET /notifications). Title and
 * message are shown exactly as the server sends them (it writes them in the
 * person's language); cards link to their screen (old links are mapped per role).
 */
export function NotificationsPage() {
  const t = useT();
  const f = useFormat();
  const { role } = useAuth();
  const { notifications, isLoading, error, fetchNotifications, markAsRead, markAllAsRead } = useNotification();
  const [markingAll, setMarkingAll] = useState(false);
  const anyUnread = notifications.some((n) => n.status === "unread");

  const onMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllAsRead();
      showSuccess(t("common.notifications.allRead"));
      announce(t("common.notifications.allRead"));
    } catch {
      showError(t("common.notifications.markAllFailed"));
    } finally {
      setMarkingAll(false);
    }
  };

  useEffect(() => {
    fetchNotifications({ limit: 50 });
  }, [fetchNotifications]);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader
        title={t("common.notifications.title")}
        actions={
          anyUnread ? (
            <Button variant="outline" className="w-full md:w-auto" onClick={onMarkAll} disabled={markingAll}>
              <IconChecks aria-hidden="true" className="size-5" />
              {markingAll ? t("common.states.saving") : t("common.actions.markAllRead")}
            </Button>
          ) : undefined
        }
      />
      {error && notifications.length === 0 ? (
        <ErrorState message={error} onRetry={() => fetchNotifications({ limit: 50 })} />
      ) : isLoading && notifications.length === 0 ? (
        <SkeletonList count={3} />
      ) : notifications.length === 0 ? (
        <EmptyState icon={IconBell} title={t("common.notifications.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {notifications.map((n) => {
            const unread = n.status === "unread";
            const href = notificationHref(n.actionUrl, role);
            const body = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-base font-semibold [overflow-wrap:anywhere] text-foreground">{n.title}</p>
                  {unread && (
                    <span className="shrink-0 rounded-full bg-info-tint px-2.5 py-0.5 text-sm font-semibold text-info-ink">
                      {t("common.notifications.unread")}
                    </span>
                  )}
                </div>
                <p className="text-base [overflow-wrap:anywhere] text-foreground">{n.message}</p>
                <p className="text-sm text-muted-foreground">{f.relativeDateTime(n.createdAt)}</p>
              </>
            );
            const cardClass = cn(
              "flex flex-col gap-1 rounded-xl border bg-card p-4",
              unread ? "border-info/40" : "border-border",
            );
            return (
              <li key={n.id}>
                {href ? (
                  <Link
                    to={href}
                    onClick={() => unread && markAsRead(n.id)}
                    className={cn(cardClass, "font-normal hover:bg-accent")}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={cardClass}>
                    {body}
                    {unread && (
                      <button
                        type="button"
                        onClick={() => markAsRead(n.id)}
                        className="mt-1 min-h-11 w-fit rounded-lg px-2 text-base text-primary hover:bg-accent"
                      >
                        {t("common.actions.markRead")}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
