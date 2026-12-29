// Ingatan bot: riwayat chat terakhir dan catatan pendek tentang pemilik, disimpan di data/ingatan.json
const fs = require("fs")
const path = require("path")

const DATA_DIR = path.join(__dirname, "data")
const FILE = path.join(DATA_DIR, "ingatan.json")
const BROKEN_FILE = path.join(DATA_DIR, "ingatan-rusak.json")
const MAX_NOTES = 20          // baris catatan
const MAX_NOTE_LENGTH = 200   // huruf per baris

// Pengaman tambahan selain instruksi ke AI: password, PIN, dan deretan 9 angka atau lebih tidak boleh masuk catatan
const SECRET = /password|kata sandi|\bpin\b\D{0,10}\d{4}|\botp\b|\bcvv\b|api key|(\d[\s.-]?){9,}/i
const hasSecret = (note) => SECRET.test(note.replace(/\d{4}-\d{2}-\d{2}/g, "")) // tanggal bukan rahasia

function load() {
    let raw
    try {
        raw = fs.readFileSync(FILE, "utf8")
    } catch {
        return { history: [], notes: [] } // belum pernah ada ingatan
    }
    try {
        const { history, notes } = JSON.parse(raw)
        if (!Array.isArray(history) || !Array.isArray(notes)) throw new Error("isinya tidak lengkap")
        return { history, notes }
    } catch (err) {
        console.error(`[ingatan] File rusak (${err.message}), dipindah ke ingatan-rusak.json dan mulai dari kosong`)
        fs.renameSync(FILE, BROKEN_FILE)
        return { history: [], notes: [] }
    }
}

const memory = load()

function save() {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    // Tulis ke file sementara dulu supaya ingatan tidak rusak kalau bot mati di tengah penyimpanan
    fs.writeFileSync(FILE + ".tmp", JSON.stringify(memory, null, 2))
    fs.renameSync(FILE + ".tmp", FILE)
}

function addExchange(question, answer) {
    const time = new Date().toISOString()
    memory.history.push({ role: "user", text: question, time }, { role: "ai", text: answer, time })
    save()
}

// Chat yang dimulai bot, jadi belum ada pesan pemilik sebelumnya
function addFirstChat(text, kind) {
    memory.history.push({ role: "ai", text, time: new Date().toISOString(), first: kind })
    save()
}

// Buang pesan terlama; kalau notes diisi, catatan lama diganti
function dropOldest(count, notes) {
    memory.history.splice(0, count)
    if (notes) {
        memory.notes = notes
            .filter((note) => !hasSecret(note))
            .map((note) => note.slice(0, MAX_NOTE_LENGTH))
            .slice(0, MAX_NOTES)
    }
    save()
}

function clear() {
    memory.history = []
    memory.notes = []
    for (const file of [FILE, FILE + ".tmp", BROKEN_FILE]) fs.rmSync(file, { force: true })
}

module.exports = { memory, addExchange, addFirstChat, dropOldest, clear, MAX_NOTES }
