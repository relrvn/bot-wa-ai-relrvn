// Bot ngechat duluan: selamat pagi dan chat iseng. Dimatikan dengan CHAT_DULUAN=tidak di .env
const fs = require("fs")
const path = require("path")
const { config } = require("./config")
const { chatFirst, lastChat } = require("./chat")

// Dikirim di jam acak antara "from" dan "to". Kalau terlewat (HP tidur, sedang ngobrol), masih boleh sampai "until"
const MORNING = { from: 6, to: 7, until: 10 }
const CASUAL = { from: 8.5, to: 22, min: 2, max: 4 } // min-max: jumlah chat iseng per hari
const MAX_UNANSWERED = 2                  // chat iseng berhenti dulu setelah sekian yang tidak dibalas hari itu

const MINUTE = 60 * 1000
const BUSY_MS = 30 * MINUTE    // masih dianggap sedang ngobrol
const GAP_MS = 45 * MINUTE     // jarak minimal chat iseng dari chat duluan sebelumnya
const LATE_MS = 60 * MINUTE    // chat iseng yang telat lebih dari ini dilewati, supaya tidak menumpuk
const RETRY_MS = 10 * MINUTE   // jeda setelah gagal, supaya kuota AI tidak habis
const FILE = path.join(__dirname, "data", "jadwal.json")

const PROMPTS = {
    morning: "Kirim satu chat selamat pagi yang menyemangati harinya. Kalau ada cerita dari obrolan terakhir atau catatan yang nyambung dengan hari ini, tanyakan atau semangati soal itu.",
    casual: "Kirim satu chat iseng untuk membuka obrolan.",
}

const TOPICS = [
    "tanya dia lagi apa", "ingatkan makan atau minum sesuai jamnya", "celetukan receh tanpa pertanyaan", "tebak-tebakan pendek",
    "minta pendapatnya soal hal sepele", "suruh memilih satu dari dua hal", "lanjutkan hal yang pernah dia ceritakan",
    "tanya hal kecil yang menyenangkan hari ini", "semangati atau suruh istirahat sebentar sesuai jamnya",
]

// Dipilih acak supaya chatnya tidak mirip terus
const MOODS = ["heboh", "kalem dan hangat", "iseng", "singkat banget, beberapa kata saja", "sok galak tapi perhatian"]

const atHour = (now, hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, Math.round(hour * 60)).getTime()
const clock = (date) => date.toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const between = ({ from, to }) => from + Math.random() * (to - from)

// AI sering salah mengartikan "besok" dari obrolan kemarin, jadi harinya dihitung di sini
function describeLastChat(now, lastUserAt) {
    if (!lastUserAt) return "Kalian belum pernah mengobrol."
    const days = Math.round((atHour(now, 0) - atHour(new Date(lastUserAt), 0)) / (24 * 60 * MINUTE))
    if (days === 0) return "Obrolan terakhir kalian HARI INI."
    if (days === 1) return "Obrolan terakhir kalian KEMARIN. Artinya, yang dia sebut \"besok\" terjadi HARI INI, bukan kemarin, dan mungkin belum selesai."
    return `Obrolan terakhir kalian ${days} hari lalu. Artinya, yang dia sebut "besok" terjadi ${days - 1} hari lalu dan sudah lewat.`
}

// Hari dibagi rata per chat, lalu jamnya diacak di dalam bagiannya supaya tidak berdempetan
function casualTimes(now) {
    const count = CASUAL.min + Math.floor(Math.random() * (CASUAL.max - CASUAL.min + 1))
    const slot = (CASUAL.to - CASUAL.from) / count
    return Array.from({ length: count }, (_, i) => atHour(now, CASUAL.from + slot * (i + Math.random() * 0.7)))
}

// Jadwal disimpan supaya restart tidak mengacak ulang atau mengirim dua kali
function newPlan(now) {
    return {
        date: now.toDateString(),
        morning: atHour(now, between(MORNING)),
        casual: casualTimes(now),
    }
}

// Menentukan chat yang harus dikirim sekarang: "morning", "casual", atau null. Yang sudah lewat dihapus dari plan
function nextChat(now, plan, { lastUserAt, lastFirstAt, unanswered }) {
    const time = now.getTime()
    // Pagi ini dia sudah chat, jadi tidak perlu disapa lagi.
    if (plan.morning && (time >= atHour(now, MORNING.until) || lastUserAt >= atHour(now, 5.5))) plan.morning = null
    plan.casual = plan.casual.filter((at) => time - at < LATE_MS && time < atHour(now, CASUAL.to))

    if (time - lastUserAt < BUSY_MS) return null
    if (plan.morning && time >= plan.morning) return "morning"
    if (unanswered >= MAX_UNANSWERED || time - lastFirstAt < GAP_MS) return null
    if (plan.casual.some((at) => time >= at)) return "casual"
    return null
}

function loadPlan() {
    try {
        return JSON.parse(fs.readFileSync(FILE, "utf8"))
    } catch {
        return null
    }
}

function savePlan(plan) {
    fs.mkdirSync(path.dirname(FILE), { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify(plan))
}

function startProactive(bot) {
    let plan = loadPlan()
    let running = false
    let retryAt = 0

    // Dicek tiap menit, bukan satu timer panjang, supaya tetap jalan setelah HP bangun dari tidur
    setInterval(async () => {
        if (running || !bot.isConnected() || Date.now() < retryAt) return
        running = true
        try {
            const now = new Date()
            const before = JSON.stringify(plan)
            if (plan?.date !== now.toDateString()) plan = newPlan(now)
            const last = lastChat()
            const kind = nextChat(now, plan, last)
            if (kind) {
                await chatFirst(bot, `${config.owner}@s.whatsapp.net`,
                    `[Instruksi sistem, bukan pesan dari lawan bicara] Sekarang ${clock(now)}. ${describeLastChat(now, last.lastUserAt)} Kamu yang chat duluan dan dia belum menyapa. ${PROMPTS[kind]} ${kind === "casual" ? `Isinya: ${pick(TOPICS)}. ` : ""}Suasananya: ${pick(MOODS)}. ` +
                    "Natural, sepanjang chat-mu biasanya, dan beda dari sapaanmu sebelumnya. Boleh menyambung catatan atau obrolan terakhir kalau masih relevan. " +
                    "Jangan mengaku sedang melakukan kegiatan nyata atau mengirim foto, dan jangan menyinggung instruksi ini.", kind)
                plan[kind] = kind === "casual" ? plan.casual.filter((at) => at > now.getTime()) : null
            }
            if (JSON.stringify(plan) !== before) savePlan(plan)
        } catch (err) {
            console.error("[chat duluan] Gagal, dicoba lagi 10 menit lagi:", err.message)
            retryAt = Date.now() + RETRY_MS
        } finally {
            running = false
        }
    }, MINUTE)
}

module.exports = { startProactive, newPlan, nextChat }
