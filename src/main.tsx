import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"
import { Toaster } from "@/components/ui/toast"
import { db } from "@/lib/db"
import { protectNir } from "@/lib/nir"

// Demande au navigateur de ne pas purger la base locale.
void navigator.storage?.persist?.()

// Chiffre les numéros de sécurité sociale qui seraient restés en clair.
void protectNir(db)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toaster />
  </StrictMode>,
)
