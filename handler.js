// Menentukan apa yang dilakukan pada setiap pesan masuk. Hanya pesan pribadi dari pemilik yang dilayani
const { config } = require("./config")
const { chatWithOwner, showMemory, forget } = require("./chat")

// WhatsApp memakai dua macam ID: nomor HP (@s.whatsapp.net) dan ID acak (@lid).
// Kalau yang datang ID acak, nomornya ada di remoteJidAlt atau di catatan sesi
async function isOwner(key, findNumber) {
    let ids = [key.remoteJid, key.remoteJidAlt]
    if (!ids.some((id) => id?.endsWith("@s.whatsapp.net"))) ids = [await findNumber(key.remoteJid)]
    return ids.some((id) => id?.endsWith("@s.whatsapp.net") && id.split("@")[0].split(":")[0] === config.owner)
}

function duration(seconds) {
    const hours = Math.floor(seconds / 3600)
    return `${hours >= 24 ? `${Math.floor(hours / 24)} hari ` : ""}${hours % 24} jam ${Math.floor((seconds % 3600) / 60)} menit`
}

function statusText() {
    const restarts = Number(process.env.WATCHDOG_RESTARTS || 0)
    return `✅ *Bot aktif*\nMenyala selama: ${duration(process.uptime())}\n` +
        `Dinyalakan ulang watchdog: ${restarts} kali${restarts ? `\nTerakhir karena: ${process.env.WATCHDOG_REASON}` : ""}`
}

// type selain "notify" = pesan lama yang baru masuk setelah tersambung lagi
async function handleMessage(bot, { key, message }, type, findNumber) {
    const jid = key.remoteJid
    if (!message || key.fromMe || type !== "notify") return
    if (!jid?.endsWith("@s.whatsapp.net") && !jid?.endsWith("@lid")) return // grup, status, dan channel

    // Pesan yang bisa hilang sendiri dibungkus satu lapis lagi
    const content = message.ephemeralMessage?.message || message
    const text = (content.conversation || content.extendedTextMessage?.text || "").trim()
    if (!text) return

    if (!(await isOwner(key, findNumber))) {
        console.log("[bot] Ada pesan dari nomor lain, tidak dibalas. Kalau itu kamu, periksa NOMOR_KAMU di .env")
        return
    }

    switch (text.toLowerCase()) {
        case "!status":
            return bot.sendMessage(jid, { text: statusText() })
        case "!ingatan":
            return showMemory(bot, jid)
        case "!lupa":
            return forget(bot, jid, false)
        case "!lupa ya":
            return forget(bot, jid, true)
    }
    chatWithOwner(bot, jid, text)
}

module.exports = { handleMessage }
