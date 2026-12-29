// Membaca .env dan memeriksa apakah bot siap jalan. Dipanggil paling awal
const fs = require("fs")
const path = require("path")

const STOP_CODE = 78 // dibaca watchdog: berhenti, jangan dinyalakan ulang

try {
    process.loadEnvFile(path.join(__dirname, ".env"))
} catch {} // tidak ada .env: ketahuan di check()

const isYes = (value) => /^(ya|yes|true|1|on)$/i.test((value || "").trim())

// "0812-3456", "+62 812 3456", dan "62812 3456" semuanya menjadi "628123456"
function cleanNumber(value) {
    return (value || "").replace(/\D/g, "").replace(/^0/, "62")
}

const config = {
    owner: cleanNumber(process.env.NOMOR_KAMU),
    ownerName: (process.env.NAMA_KAMU || "").trim(),
    chatFirst: isYes(process.env.CHAT_DULUAN),
}

// Server biasanya memakai UTC, jadi zona waktu diatur di sini supaya "pagi" benar-benar pagi
process.env.TZ = process.env.ZONA_WAKTU?.trim() || "Asia/Jakarta"

function check() {
    const problems = []
    if (!process.env.GEMINI_API_KEY?.trim()) problems.push("GEMINI_API_KEY belum diisi")
    if (/@lid/.test(process.env.NOMOR_KAMU)) problems.push("NOMOR_KAMU diisi nomor HP biasa, bukan ID yang berakhiran @lid")
    else if (!/^\d{9,15}$/.test(config.owner)) problems.push("NOMOR_KAMU belum diisi atau salah")
    let persona = ""
    try {
        persona = fs.readFileSync(path.join(__dirname, "persona.md"), "utf8")
    } catch {}
    if (!persona.trim()) problems.push("persona.md masih kosong. Buat isinya di https://relrvn.github.io/persona-bot-relrvn/")
    if (!problems.length) return
    console.error(`❌  Bot belum siap:\n${problems.map((p) => `   - ${p}`).join("\n")}`)
    process.exit(STOP_CODE)
}

module.exports = { config, check, cleanNumber, STOP_CODE }
