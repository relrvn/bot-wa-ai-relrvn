# bot-wa-ai

Chatbot WhatsApp pribadi buat wota: ngobrol dengan bot yang gayanya mirip oshimu. Otaknya Gemini, dan bisa jalan di HP Android lewat Termux.

Ini proyek penggemar, tidak terkait dengan JKT48 atau membernya.

- Persona dibuat otomatis dari post publik member di X, dibantu Grok
- Semuanya bisa diedit sendiri di satu file teks, `persona.md`
- Ingat obrolan lama, walaupun bot dinyalakan ulang
- Bisa ngechat duluan: selamat pagi dan chat iseng
- **Cuma membalas satu nomor, yaitu nomormu sendiri** yang diisi di `.env`
- Dijaga watchdog, jadi menyala lagi sendiri kalau mati atau macet

**`persona.md` di sini sengaja kosong.** Buat dulu isinya di [halaman pembuat persona](https://relrvn.github.io/persona-bot-relrvn/) ([kodenya di persona-bot](https://github.com/relrvn/persona-bot-relrvn)). Bot tidak akan menyala sebelum file itu diisi.

## Bot ini cuma membalas nomormu sendiri

Bot hanya melayani **satu nomor**, yaitu yang kamu isi di `NOMOR_KAMU` di file `.env`:

```sh
NOMOR_KAMU=6281234567890
```

- Isi dengan **nomor WhatsApp-mu sendiri**, yang kamu pakai untuk chat ke bot. **Bukan nomor botnya.**
- Pakai nomor HP biasa. `0812...` dan `+62 812...` juga boleh, tapi jangan ID yang berakhiran `@lid`.
- Chat dari nomor lain dan semua grup **diabaikan**, termasuk perintah seperti `!status`. Jadi orang lain tidak bisa memakai botmu atau melihat ingatannya.
- Kalau `NOMOR_KAMU` kosong, bot tidak mau menyala.
- Ganti nomor? Ubah `NOMOR_KAMU`, lalu matikan dan nyalakan lagi botnya. Ingatan bot tetap ada, jadi kirim `!lupa` dulu kalau nomor barunya dipakai orang lain.

## Baca dulu

- **Pakai nomor cadangan untuk bot.** Bot ini memakai [Baileys](https://github.com/WhiskeySockets/Baileys), yang tidak resmi dan tidak terkait dengan WhatsApp. Nomornya bisa diblokir.
- **Jangan curhat rahasia.** Isi obrolan dan `persona.md` dikirim ke Gemini. Di paket gratis, Google boleh memakainya untuk mengembangkan produk dan bisa dibaca peninjau manusia.
- **Umur minimal 18 tahun**, sesuai [syarat Gemini API](https://ai.google.dev/gemini-api/terms).
- **Ini bot, bukan membernya.** Jangan dipakai mengaku sebagai member ke orang lain. Bot diinstruksikan mengaku AI kalau ditanya serius, dan hubungannya sebatas idol dan fans.
- **Pakai yang publik saja.** Jangan masukkan private message berbayar atau urusan pribadi member ke persona.

## Yang dibutuhkan

- HP Android yang nyala dan dicas terus, atau server/PC dengan Node.js 22.12 ke atas
- Dua nomor WhatsApp: satu untuk bot, satu nomormu sendiri
- API key gratis dari [Google AI Studio](https://aistudio.google.com/apikey)

## Pasang di HP (Termux)

1. Pasang Termux dari [F-Droid](https://f-droid.org/packages/com.termux/), lalu jalankan:

   ```sh
   pkg update && pkg upgrade -y
   pkg install nodejs git
   termux-setup-storage
   ```

2. Unduh botnya:

   ```sh
   git clone https://github.com/relrvn/bot-wa-ai-relrvn ~/bot
   cd ~/bot
   sh mulai.sh
   ```

3. Isi `GEMINI_API_KEY` dan `NOMOR_KAMU` (nomormu sendiri, bukan nomor bot), lalu simpan dengan Ctrl+O, Enter, Ctrl+X:

   ```sh
   nano .env
   ```

4. Buat personanya di [halaman pembuat persona](https://relrvn.github.io/persona-bot-relrvn/): isi username X member, kirim prompt-nya ke Grok, tempel jawabannya, lalu unduh `persona.md`. Setelah itu ganti `persona.md` yang kosong di folder bot:

   ```sh
   cp "$(ls -t ~/storage/downloads/persona*.md | head -1)" ~/bot/persona.md
   ```

   Perintah ini mengambil unduhan yang paling baru, jadi tetap benar walaupun namanya `persona (1).md`.

5. Jalankan lagi `sh mulai.sh` dan masukkan nomor **bot**. Di WhatsApp nomor bot, buka **Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon**, lalu ketik kodenya.

6. Chat nomor bot dari nomormu sendiri.

Supaya tidak dimatikan Android, buka pengaturan baterai Termux dan pilih "Tidak dibatasi" (namanya beda-beda di tiap HP).

## Pasang di server atau PC

```sh
git clone https://github.com/relrvn/bot-wa-ai-relrvn
cd bot-wa-ai-relrvn
npm ci --omit=dev
cp .env.example .env    # lalu isi
npm start
```

Sebelum `npm start`, isi juga `persona.md` dengan hasil dari [halaman pembuat persona](https://relrvn.github.io/persona-bot-relrvn/).

## Mematikan, menyalakan lagi, dan update

- **Mematikan:** tekan Ctrl+C di terminal.
- **Menyalakan lagi:** `cd ~/bot` lalu `sh mulai.sh`. Di PC: `npm start`. Tidak perlu pairing ulang.
- **Update ke versi baru:** matikan bot, jalankan perintah ini di folder bot, lalu nyalakan lagi. Pengaturan, persona, dan ingatan tidak hilang.

  ```sh
  git pull
  npm ci --omit=dev
  ```

## Pengaturan

Semuanya ada di `.env`. Setelah mengubahnya, matikan dan nyalakan lagi botnya.

| Pengaturan | Fungsi |
|---|---|
| `GEMINI_API_KEY` | Wajib. API key dari Google AI Studio |
| `NOMOR_KAMU` | Wajib. Nomormu sendiri, satu-satunya yang dibalas bot |
| `NAMA_KAMU` | Nama panggilanmu, boleh kosong |
| `CHAT_DULUAN` | `ya` atau `tidak`. Bot menyapa pagi dan chat iseng 2-4 kali sehari |
| `ZONA_WAKTU` | WIB `Asia/Jakarta`, WITA `Asia/Makassar`, WIT `Asia/Jayapura` |
| `GEMINI_MODEL` | Boleh kosong. Isi kalau mau memilih model Gemini sendiri |

## Mengubah kepribadian

Edit `persona.md`, atau buat yang baru di halaman pembuat persona untuk ganti member. Tidak perlu menyalakan ulang bot.

Grok bisa salah, jadi baca lagi hasilnya dan hapus yang keliru. Yang paling berpengaruh adalah **contoh balasan**: makin banyak, makin terasa gayanya.

## Perintah di WhatsApp

| Perintah | Fungsi |
|---|---|
| `!status` | Lama menyala dan berapa kali dinyalakan ulang |
| `!ingatan` | Lihat catatan bot tentang kamu |
| `!lupa` | Hapus semua ingatan (perlu konfirmasi) |

## Watchdog

`watchdog.js` menyalakan bot dan memulainya lagi kalau:

- bot mati sendiri
- bot macet, tidak memberi kabar selama 2 menit
- bot terputus dari WhatsApp selama 10 menit

Kalau mati terus-menerus, jedanya makin panjang, dari 5 detik sampai 5 menit. Catatannya ada di `data/watchdog.log`.

Watchdog tidak bisa menolong kalau HP mati atau Android menutup seluruh Termux. Supaya bot menyala sendiri setelah HP dinyalakan ulang, pasang [Termux:Boot](https://f-droid.org/packages/com.termux.boot/) dari F-Droid, buka aplikasinya sekali, lalu:

```sh
mkdir -p ~/.termux/boot
echo 'sh ~/bot/mulai.sh' > ~/.termux/boot/bot.sh
```

## Kalau ada masalah

| Masalah | Coba ini |
|---|---|
| Bot tidak membalas | Cocokkan `NOMOR_KAMU` dengan nomor yang kamu pakai untuk chat. Isi nomor HP biasa, bukan ID yang berakhiran `@lid` |
| "kuotanya lagi habis" | Kuota gratis Gemini habis. Reset tiap tengah malam waktu Pasifik (14.00 atau 15.00 WIB) |
| "lagi ada gangguan" | Server Gemini penuh atau API key salah. Lihat pesan di terminal |
| "Sesi ini sedang dipakai di tempat lain" | Ada dua bot dengan sesi yang sama. Matikan salah satu |
| Mau pairing ulang | Hentikan bot, hapus folder `sesi`, lalu jalankan lagi |

## Isi folder

| File | Fungsi |
|---|---|
| `persona.md` | Kepribadian bot. Kosong, kamu isi sendiri |
| `watchdog.js` | Penjaga bot |
| `index.js` | Koneksi WhatsApp |
| `handler.js` | Memilah pesan masuk dan perintah |
| `chat.js` | Obrolan |
| `ai.js` | Penghubung ke Gemini |
| `memory.js` | Ingatan |
| `proactive.js` | Chat duluan |
| `config.js` | Membaca `.env` |

Jangan pernah membagikan `.env`, `sesi/`, atau `data/`. Isinya API key, akses ke WhatsApp bot, dan obrolanmu.

## Lisensi

[MIT](LICENSE)
