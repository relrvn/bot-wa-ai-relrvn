// Koneksi WhatsApp. Jalankan lewat "npm start" supaya dijaga watchdog.js
const fs = require("fs")
const path = require("path")
const readline = require("readline")
const pino = require("pino")
const { makeWASocket, useMultiFileAuthState, fetchLatestWaWebVersion, DisconnectReason, Browsers } = require("baileys")
const { config, check, cleanNumber, STOP_CODE } = require("./config")
check()
const { handleMessage } = require("./handler")
const { startProactive } = require("./proactive")

const SESSION_DIR = path.join(__dirname, "sesi")
const RETRY_MS = 5000
const REPLACED_RETRY_MS = 60 * 1000 // sesi yang sama sedang dipakai bot lain, jangan berebut terus
const HEARTBEAT_MS = 15 * 1000

let sock = null       // koneksi yang sedang aktif (null = sedang terputus)
let botNumber = null  // nomor untuk pairing, cukup ditanya sekali
let pairing = false   // sedang menunggu pemilik, jadi watchdog tidak perlu curiga

// Kabari watchdog bahwa bot masih hidup
function heartbeat() {
    if (process.connected) process.send({ state: sock ? "terhubung" : pairing ? "pairing" : "terputus" })
}
setInterval(heartbeat, HEARTBEAT_MS)
// Watchdog-nya mati: ikut berhenti, supaya tidak ada dua bot yang jalan bersamaan
process.on("disconnect", () => process.exit(0))

// Promise gagal yang tidak tertangani jangan sampai mematikan bot, cukup dicatat
process.on("unhandledRejection", (err) => console.error("[error]", err?.message || err))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Dipakai untuk mengirim. Membalas bisa makan waktu, jadi selalu pakai koneksi terbaru,
// tunggu kalau sedang terputus, dan ulangi kalau putus di tengah pengiriman
const bot = {
    isConnected: () => sock !== null,

    async sendMessage(...args) {
        for (let attempt = 1; ; attempt++) {
            while (!sock) await wait(1000)
            const used = sock
            try {
                return await used.sendMessage(...args)
            } catch (err) {
                const disconnected = sock !== used || err?.output?.statusCode === DisconnectReason.connectionClosed
                if (!disconnected || attempt === 3) throw err
                await wait(1000)
            }
        }
    },

    // Status "mengetik"; tidak penting, jadi dilewati saja kalau sedang terputus
    async sendPresenceUpdate(...args) {
        await sock?.sendPresenceUpdate(...args)
    },
}

function ask(prompt) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
        rl.question(prompt, (answer) => {
            rl.close()
            resolve(answer)
        })
    })
}

async function askBotNumber() {
    for (;;) {
        const number = cleanNumber(await ask("📱  Nomor WhatsApp untuk BOT, diawali 62: "))
        if (number === config.owner) console.log("Itu NOMOR_KAMU. Bot harus memakai nomor lain, supaya kamu bisa chat dengannya.")
        else if (/^\d{9,15}$/.test(number)) return number
        else console.log("Nomornya kurang pas, contoh: 6281234567890")
    }
}

async function showPairingCode(socket) {
    try {
        const code = await socket.requestPairingCode(botNumber)
        console.log(`\n🔑  Kode pairing: ${code.slice(0, 4)}-${code.slice(4)}`)
        console.log("Di WhatsApp nomor bot: Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon\n")
    } catch (err) {
        console.error("❌  Gagal meminta kode, coba masukkan lagi nomornya:", err.message)
        botNumber = null
        socket.end(err)
    }
}

function start(delayMs) {
    setTimeout(() => {
        connect().catch((err) => {
            console.error("❌  Gagal menyambung, mencoba lagi:", err.message)
            start(RETRY_MS)
        })
    }, delayMs)
}

async function connect() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR)
    pairing = !state.creds.registered
    if (pairing && !botNumber) botNumber = await askBotNumber()

    // Versi yang basi ditolak WhatsApp, jadi ambil yang terbaru. Kalau gagal, pakai bawaan Baileys
    const { version } = await fetchLatestWaWebVersion()
    const socket = makeWASocket({ auth: state, version, logger: pino({ level: "silent" }), browser: Browsers.ubuntu("Chrome") })
    let codeShown = false

    socket.ev.on("creds.update", saveCreds)

    socket.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
        // Event qr berarti WhatsApp siap menautkan. Kodenya diminta sekali per koneksi
        if (qr && !codeShown) {
            codeShown = true
            showPairingCode(socket)
        }
        if (connection === "open") {
            sock = socket
            pairing = false
            console.log("✔  Bot terhubung ke WhatsApp")
            heartbeat()
        }
        if (connection === "close") {
            sock = null
            closed(lastDisconnect?.error?.output?.statusCode)
        }
    })

    socket.ev.on("messages.upsert", ({ messages, type }) => {
        // Pesan beruntun bisa datang sekaligus dalam satu event
        for (const message of messages) {
            handleMessage(bot, message, type, () => socket.signalRepository.lidMapping.getLIDForPN(`${config.owner}@s.whatsapp.net`))
                .catch((err) => console.error("[pesan]", err.message))
        }
    })
}

function closed(code) {
    if (code === DisconnectReason.loggedOut) {
        console.log("❌  Perangkat dikeluarkan dari WhatsApp, perlu pairing ulang")
        fs.rmSync(SESSION_DIR, { recursive: true, force: true })
        start(RETRY_MS)
    } else if (code === DisconnectReason.forbidden) {
        console.error("❌  WhatsApp menolak nomor ini, mungkin diblokir. Buka WhatsApp di HP untuk mengeceknya")
        process.exit(STOP_CODE)
    } else if (code === DisconnectReason.connectionReplaced) {
        console.log("❌  Sesi ini sedang dipakai di tempat lain. Pastikan cuma ada satu bot yang menyala")
        start(REPLACED_RETRY_MS)
    } else if (code === DisconnectReason.restartRequired) {
        start(0) // wajar setelah pairing
    } else {
        console.log(`❌  Koneksi terputus (${code}), menyambung lagi...`)
        start(RETRY_MS)
    }
}

start(0)
if (config.chatFirst) startProactive(bot)
