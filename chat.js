// Obrolan AI dengan pemilik bot: menggabungkan pesan beruntun, membalas satu per satu, dan mengingat riwayat
const { askAI, summarize } = require("./ai")
const { memory, addExchange, addFirstChat, dropOldest, clear, MAX_NOTES } = require("./memory")

const WAIT_MS = 3000        // tunggu sebentar, siapa tahu pemilik masih mengetik lanjutannya
const MAX_HISTORY = 40      // lewat dari ini, pesan terlama diringkas jadi catatan
const SUMMARIZE_COUNT = 20  // jumlah pesan terlama yang diringkas sekaligus
const CONFIRM_MS = 2 * 60 * 1000

let pending = []
let timer = null
let queue = Promise.resolve()
let forgetAskedAt = 0
let lastUserAt = Date.parse(memory.history.findLast((m) => m.role === "user")?.time) || 0

function enqueue(job) {
    const result = queue.then(job)
    queue = result.catch((err) => console.error("[ai error]", err.message))
    return result
}

// Status "mengetik" di WA hilang sendiri, jadi diulang selama menunggu AI
function startTyping(bot, jid) {
    const showTyping = () => bot.sendPresenceUpdate("composing", jid).catch(() => {})
    showTyping()
    return setInterval(showTyping, 10000)
}

async function reply(bot, jid, message) {
    const typing = startTyping(bot, jid)
    try {
        const answer = await askAI(memory.history.slice(-MAX_HISTORY), message, memory.notes)
        await bot.sendMessage(jid, { text: answer })
        addExchange(message, answer)
    } catch (err) {
        console.error("[ai error]", err.message)
        const reason = err.status === 429 ? "kuotanya lagi habis" : "lagi ada gangguan"
        await bot.sendMessage(jid, { text: `⚠️ AI belum bisa balas, ${reason}. Coba lagi nanti ya.` })
    } finally {
        clearInterval(typing)
    }
}

// Pindahkan isi penting dari pesan terlama ke catatan
async function tidyMemory() {
    if (memory.history.length <= MAX_HISTORY) return
    try {
        dropOldest(SUMMARIZE_COUNT, await summarize(memory.notes, memory.history.slice(0, SUMMARIZE_COUNT), MAX_NOTES))
    } catch (err) {
        console.error("[ingatan] Gagal meringkas, dicoba lagi nanti:", err.message)
        // Gagal terus: buang yang terlama supaya file tidak membesar tanpa batas
        if (memory.history.length > MAX_HISTORY * 3) dropOldest(SUMMARIZE_COUNT)
    }
}

function chatWithOwner(bot, jid, text) {
    lastUserAt = Date.now()
    pending.push(text)
    clearTimeout(timer)
    timer = setTimeout(() => {
        const message = pending.join("\n")
        pending = []
        // Error-nya sudah dicatat di enqueue
        enqueue(() => reply(bot, jid, message)).catch(() => {})
        enqueue(tidyMemory).catch(() => {})
    }, WAIT_MS)
}

// Bot yang mulai chat. Melempar error kalau gagal, tanpa mengirim pesan gangguan ke pemilik
function chatFirst(bot, jid, instruction, kind) {
    return enqueue(async () => {
        const typing = startTyping(bot, jid)
        try {
            const text = await askAI(memory.history.slice(-MAX_HISTORY), instruction, memory.notes)
            await bot.sendMessage(jid, { text })
            addFirstChat(text, kind)
        } finally {
            clearInterval(typing)
        }
    })
}

// Kapan pemilik terakhir chat, kapan bot terakhir chat duluan, dan berapa chat iseng hari ini yang belum dibalas
function lastChat() {
    const today = new Date().toDateString()
    const lastReply = memory.history.findLastIndex((m) => !m.first)
    return {
        lastUserAt,
        lastFirstAt: Date.parse(memory.history.findLast((m) => m.first)?.time) || 0,
        unanswered: memory.history.slice(lastReply + 1).filter((m) => m.first === "casual" && new Date(m.time).toDateString() === today).length,
    }
}

async function showMemory(bot, jid) {
    const notes = memory.notes.length
        ? memory.notes.map((note) => `- ${note}`).join("\n")
        : "Belum ada catatan. Catatan dibuat dari obrolan yang sudah lama."
    await bot.sendMessage(jid, { text: `🧠 *Catatan tentang kamu*\n${notes}\n\nPesan terakhir yang diingat: ${memory.history.length}` })
}

async function forget(bot, jid, confirmed) {
    if (!confirmed || Date.now() - forgetAskedAt > CONFIRM_MS) {
        forgetAskedAt = Date.now()
        await bot.sendMessage(jid, { text: "⚠️ Semua riwayat chat dan catatan akan dihapus dan tidak bisa dikembalikan.\nKetik *!lupa ya* dalam 2 menit kalau yakin." })
        return
    }
    forgetAskedAt = 0
    // Lewat antrean, supaya balasan yang sedang diproses tidak menulis ulang ingatan setelah dihapus
    await enqueue(async () => {
        clear()
        await bot.sendMessage(jid, { text: "🗑️ Riwayat chat dan catatan sudah dihapus." })
    })
}

module.exports = { chatWithOwner, chatFirst, lastChat, showMemory, forget }
