import { useEffect, useRef } from "react"
import { ArrowLeftIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"

export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <a href="#/" aria-label="Retour aux dossiers" className={buttonVariants({ variant: "ghost", size: "icon" })}><ArrowLeftIcon /></a>
        <h1 className="text-2xl font-semibold">{title}</h1>
      </header>
      {children}
    </main>
  )
}

/** Signal d'annulation d'un transfert, déclenché aussi quand on quitte l'écran. */
export function useAbort() {
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  return {
    start() {
      current.current?.abort()
      current.current = new AbortController()
      return current.current.signal
    },
    cancel: () => current.current?.abort(),
  }
}
