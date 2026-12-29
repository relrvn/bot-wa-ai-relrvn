// Penjaga bot: menyalakan index.js, lalu menyalakannya ulang kalau mati, macet, atau terlalu lama terputus
const { spawn } = require("child_process")
const fs = require("fs")
const path = require("path")

const STOP_CODE = 78               // dari config.js: ada yang harus dibetulkan pemilik, jadi percuma diulang
const CHECK_MS = 15 * 1000
const MAX_SILENT = 8               // pengecekan tanpa kabar (2 menit): bot macet
const MAX_OFFLINE = 40             // pengecekan dalam keadaan terputus (10 menit)
const MIN_DELAY_MS = 5 * 1000      // jeda sebelum dinyalakan ulang, berlipat dua kalau mati terus
const MAX_DELAY_MS = 5 * 60 * 1000
const STABLE_MS = 10 * 60 * 1000   // sudah menyala selama ini: jedanya kembali pendek
const LOG = path.join(__dirname, "data", "watchdog.log")
const MAX_LOG_BYTES = 100 * 1024

let child = null
let delay = MIN_DELAY_MS
let restarts = 0
let reason = ""

function log(text) {
    const line = `${new Date().toLocaleString("sv-SE")} ${text}`
    console.log(`🐶  ${line}`)
    try {
        fs.mkdirSync(path.dirname(LOG), { recursive: true })
        if (fs.existsSync(LOG) && fs.statSync(LOG).size > MAX_LOG_BYTES) fs.renameSync(LOG, LOG + ".lama")
        fs.appendFileSync(LOG, line + "\n")
    } catch {} // penyimpanan penuh jangan sampai menghentikan penjaga
}

function startBot() {
    const startedAt = Date.now()
    let silent = 0
    let offline = 0
    let killedFor = null

    child = spawn(process.execPath, [path.join(__dirname, "index.js")], {
        cwd: __dirname,
        stdio: ["inherit", "inherit", "inherit", "ipc"],
        env: { ...process.env, WATCHDOG_RESTARTS: String(restarts), WATCHDOG_REASON: reason },
    })

    child.on("message", ({ state }) => {
        silent = 0
        if (state !== "terputus") offline = 0
    })

    // Dihitung per pengecekan, bukan selisih jam, supaya HP yang baru bangun dari tidur tidak dikira macet
    const timer = setInterval(() => {
        silent++
        offline++
        if (killedFor) return
        if (silent > MAX_SILENT) killedFor = "macet"
        else if (offline > MAX_OFFLINE) killedFor = "terlalu lama terputus"
        if (killedFor) child.kill("SIGKILL")
    }, CHECK_MS)

    child.on("error", (err) => log(`Gagal menyalakan bot: ${err.message}`))
    child.on("close", (code, signal) => {
        clearInterval(timer)
        if (code === STOP_CODE) {
            log("Bot berhenti dan perlu dibetulkan dulu, lihat pesan di atas")
            process.exit(0)
        }
        if (Date.now() - startedAt > STABLE_MS) delay = MIN_DELAY_MS
        reason = killedFor || `mati sendiri (${signal || `kode ${code}`})`
        restarts++
        log(`Bot ${reason}, dinyalakan lagi dalam ${delay / 1000} detik`)
        setTimeout(startBot, delay)
        delay = Math.min(delay * 2, MAX_DELAY_MS)
    })
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
        child?.kill()
        process.exit(0)
    })
}

log("Watchdog menyala")
startBot()
