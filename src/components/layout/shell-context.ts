import { createContext, useContext, useEffect } from "react"
import { translate } from "@/i18n"

export interface ShellContextValue {
  /** Title published by the current page's <PageHeader>. */
  pageTitle: string | null
  setPageTitle: (title: string | null) => void
  /** True when the phone top bar shows the page title (field roles under 768 px). */
  titleInTopBar: boolean
}

export const ShellContext = createContext<ShellContextValue>({
  pageTitle: null,
  setPageTitle: () => {},
  titleInTopBar: false,
})

export function useShell(): ShellContextValue {
  return useContext(ShellContext)
}

/**
 * Publish the page title to the top bar and the browser tab. <PageHeader> does
 * this for you; call it directly only on screens without a PageHeader.
 */
export function usePageTitle(title: string | null | undefined) {
  const { setPageTitle } = useShell()
  useEffect(() => {
    if (!title) return
    setPageTitle(title)
    const brand = translate("common.brand.name")
    document.title = title === brand ? brand : `${title} · ${brand}`
    return () => setPageTitle(null)
  }, [title, setPageTitle])
}
