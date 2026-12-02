import { useToast } from "@/hooks/use-toast"
import { useT } from "@/i18n"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  const t = useT()

  return (
    <ToastProvider label={t("common.notifications.toastLabel")}>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose aria-label={t("common.actions.close")} />
          </Toast>
        )
      })}
      <ToastViewport label={t("common.notifications.toastRegion", { hotkey: "F8" })} />
    </ToastProvider>
  )
}
