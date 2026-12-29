# Menjalankan bot di Termux atau Linux: sh mulai.sh   (berhenti: Ctrl+C)
cd "$(dirname "$0")" || exit 1

if [ ! -f .env ]; then
    cp .env.example .env
    echo "Isi dulu .env dengan: nano .env   lalu jalankan lagi: sh mulai.sh"
    exit 1
fi

command -v node > /dev/null || { echo "Node.js belum ada. Di Termux: pkg install nodejs"; exit 1; }

# File ini baru ada setelah pemasangan selesai, jadi pemasangan yang putus di tengah akan diulang
[ -f node_modules/.package-lock.json ] || npm ci --omit=dev || exit 1

# Hanya ada di Termux: supaya tetap jalan saat layar mati
if command -v termux-wake-lock > /dev/null; then
    termux-wake-lock
    trap 'termux-wake-unlock' EXIT
fi
trap 'exit 0' INT TERM

# Kode 0 = sengaja berhenti. Selain itu watchdog-nya sendiri yang mati, jadi nyalakan lagi
until node watchdog.js; do sleep 5; done
