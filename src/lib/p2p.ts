// Transfert direct entre deux appareils (WebRTC), repris de popmart. Supabase Realtime ne sert qu'à la mise en
// relation : ses messages sont chiffrés avec une clé tirée du QR code ET du code à 6 chiffres. Les données
// passent d'un appareil à l'autre (canal chiffré DTLS) et ne sont stockées nulle part.
import { supabase } from "./supabase"
import { MAX_BYTES } from "./transfer"

export const QR_RE = /^adedom:([0-9a-f]{32})\.([A-Za-z0-9_-]{43})$/
const ICE = [{ urls: "stun:stun.l.google.com:19302" }]
const CHUNK = 16 * 1024 // taille sûre entre navigateurs
const BUFFER = 4 * 1024 * 1024 // contre-pression
const WAIT_PEER = 5 * 60 * 1000, WAIT_LINK = 30 * 1000, WAIT_ACK = 60 * 1000

export type Pairing = { room: string; secret: string; code: string }
export const qrText = ({ room, secret }: Pairing) => `adedom:${room}.${secret}`

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
const unbase64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))

export const newPairing = (): Pairing => ({
  room: [...random(16)].map((b) => b.toString(16).padStart(2, "0")).join(""),
  secret: base64(random(32)),
  code: String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0"),
})

async function signalKey({ secret, code }: Pairing) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}:${code}`))
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"])
}

type Msg = { t: string; sdp?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit }

async function seal(key: CryptoKey, message: Msg) {
  const iv = random(12)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(message))))
  return base64(new Uint8Array([...iv, ...cipher]))
}

/** null si ce n'est pas un message authentique (mauvais code, message étranger). */
async function open(key: CryptoKey, text: unknown): Promise<Msg | null> {
  try {
    if (typeof text !== "string" || text.length > 60_000) return null
    const bytes = unbase64(text)
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12))
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    return null
  }
}

function openChannel(name: string, onMessage: (data: unknown) => void) {
  const channel = supabase.channel(name, { config: { broadcast: { self: false } } })
  channel.on("broadcast", { event: "sig" }, ({ payload }) => onMessage(payload?.d))
  const ready = new Promise<void>((done, fail) => {
    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED") done()
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") fail(new Error(error?.message || "Mise en relation impossible."))
    })
  })
  return {
    ready,
    send: (d: string) => channel.send({ type: "broadcast", event: "sig", payload: { d } }),
    close: () => void supabase.removeChannel(channel),
  }
}

export const unavailable = () =>
  !window.RTCPeerConnection || !crypto.subtle ? "Ce navigateur ne permet pas le transfert direct."
    : !navigator.onLine ? "Le transfert a besoin d'Internet pour mettre les appareils en relation." : ""

const closed = () => new Error("Connexion interrompue : l'autre appareil a fermé l'écran ou perdu le réseau.")

/** L'émetteur attend le « hello » puis envoie l'offre ; le récepteur dit « hello » puis répond. */
export async function connect(role: "send" | "receive", pairing: Pairing, { signal, onState }: { signal: AbortSignal; onState: (s: string) => void }) {
  const key = await signalKey(pairing)
  return new Promise<{ dc: RTCDataChannel; close: () => void }>((done, reject) => {
    let pc: RTCPeerConnection | null = null
    let helloTimer = 0, timer = 0
    let settled = false, started = false, haveRemote = false
    const queue: RTCIceCandidateInit[] = []
    const channel = openChannel(`adedom-p2p-${pairing.room}`, (data) => { onSignal(data).catch(fail) })
    const stopSignal = () => { clearInterval(helloTimer); clearTimeout(timer); channel.close(); signal.removeEventListener("abort", onAbort) }
    const fail = (e: unknown) => {
      if (settled) return
      settled = true
      stopSignal()
      pc?.close()
      reject(e)
    }
    const onAbort = () => fail(signal.reason)
    const arm = (ms: number, message: string) => { clearTimeout(timer); timer = window.setTimeout(() => fail(new Error(message)), ms) }
    const send = (m: Msg) => void seal(key, m).then(channel.send).catch(fail)
    const hook = (dc: RTCDataChannel) => {
      const ready = () => {
        if (settled) return
        settled = true
        stopSignal()
        done({ dc, close: () => pc?.close() })
      }
      dc.binaryType = "arraybuffer"
      if (dc.readyState === "open") ready()
      else dc.onopen = ready
    }
    const addIce = async (c: RTCIceCandidateInit) => { await pc!.addIceCandidate(c).catch(() => undefined) }
    const flushIce = async () => { haveRemote = true; for (const c of queue.splice(0)) await addIce(c) }
    const makePc = () => {
      pc = new RTCPeerConnection({ iceServers: ICE })
      pc.onicecandidate = (e) => { if (e.candidate) send({ t: "ice", c: e.candidate.toJSON() }) }
      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === "failed") fail(new Error("Les deux appareils ne se joignent pas : connectez-les au même Wi-Fi."))
      }
      pc.ondatachannel = (e) => hook(e.channel)
      return pc
    }
    async function onSignal(data: unknown) {
      const m = await open(key, data)
      if (!m || settled) return
      if (role === "send" && m.t === "hello" && !started) {
        started = true
        onState("Appareil détecté, connexion…")
        arm(WAIT_LINK, "La connexion a échoué : connectez les deux appareils au même Wi-Fi.")
        const p = makePc()
        hook(p.createDataChannel("adedom", { ordered: true }))
        await p.setLocalDescription(await p.createOffer())
        send({ t: "offer", sdp: p.localDescription!.toJSON() })
      } else if (role === "receive" && m.t === "offer" && !started) {
        started = true
        clearInterval(helloTimer)
        onState("Connexion…")
        arm(WAIT_LINK, "La connexion a échoué : connectez les deux appareils au même Wi-Fi.")
        const p = makePc()
        await p.setRemoteDescription(m.sdp!)
        await flushIce()
        await p.setLocalDescription(await p.createAnswer())
        send({ t: "answer", sdp: p.localDescription!.toJSON() })
      } else if (role === "send" && m.t === "answer" && started && !haveRemote) {
        await pc!.setRemoteDescription(m.sdp!)
        await flushIce()
      } else if (m.t === "ice" && m.c) {
        if (pc && haveRemote) await addIce(m.c)
        else queue.push(m.c)
      }
    }
    if (signal.aborted) return onAbort()
    signal.addEventListener("abort", onAbort, { once: true })
    channel.ready.then(() => {
      if (settled) return
      if (role === "send") {
        onState("En attente de l'autre appareil…")
        return arm(WAIT_PEER, "Aucun appareil ne s'est connecté.")
      }
      onState("Recherche de l'autre appareil…")
      arm(WAIT_LINK, "Aucune réponse : vérifiez le code à 6 chiffres et que l'écran d'envoi est resté ouvert.")
      // Le « hello » n'est pas mis en file : on le répète.
      send({ t: "hello" })
      helloTimer = window.setInterval(() => send({ t: "hello" }), 2500)
    }).catch(fail)
  })
}

/** Envoi en blocs avec contre-pression, puis attente de l'accusé de réception. */
export async function sendText(dc: RTCDataChannel, text: string, onProgress: (percent: number) => void) {
  const bytes = new TextEncoder().encode(text)
  if (bytes.length > MAX_BYTES) throw new Error("Export trop volumineux : choisissez moins de dossiers ou excluez les photos.")
  const ack = new Promise<boolean>((done, reject) => {
    dc.onmessage = (e) => done(e.data === "ok")
    dc.onclose = () => reject(closed())
  })
  ack.catch(() => undefined)
  dc.bufferedAmountLowThreshold = BUFFER / 4
  dc.send(String(bytes.length))
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    while (dc.bufferedAmount > BUFFER) {
      if (dc.readyState !== "open") throw closed()
      await new Promise((next) => setTimeout(next, 100))
    }
    if (dc.readyState !== "open") throw closed()
    dc.send(bytes.subarray(offset, offset + CHUNK))
    onProgress(Math.floor((Math.min(offset + CHUNK, bytes.length) * 100) / bytes.length))
  }
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Pas d'accusé de réception.")), WAIT_ACK))
  if (!(await Promise.race([ack, timeout]))) throw new Error("L'autre appareil n'a pas pu lire l'export.")
}

/** Réception : la taille annoncée n'est jamais dépassée. `reply` indique à l'émetteur si l'export est lisible. */
export function receiveText(dc: RTCDataChannel, { signal, onProgress }: { signal: AbortSignal; onProgress: (percent: number) => void }) {
  return new Promise<{ text: string; reply: (ok: boolean) => void }>((done, reject) => {
    const chunks: ArrayBuffer[] = []
    let size = -1, got = 0
    const invalid = () => reject(new Error("Transfert non valide."))
    signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    dc.onclose = () => reject(closed())
    dc.onmessage = (e) => {
      if (typeof e.data === "string") {
        size = Number(e.data)
        if (!Number.isInteger(size) || size <= 0 || size > MAX_BYTES) invalid()
        return
      }
      got += (e.data as ArrayBuffer).byteLength
      if (size < 0 || got > size) return invalid()
      chunks.push(e.data as ArrayBuffer)
      onProgress(Math.floor((got * 100) / size))
      if (got < size) return
      void new Blob(chunks).text().then((text) => done({ text, reply: (ok) => { if (dc.readyState === "open") dc.send(ok ? "ok" : "ko") } }))
    }
  })
}
