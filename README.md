# Simulator pilot SAFMC 2027

Latihan terbang, mengambil payload dengan roda, dan drop di labirin, memakai radio asli atau keyboard. Drone, baterai, magnet, dan aturan misinya dibuat semirip mungkin dengan drone tim.

![Menu simulator: pilih latihan di kiri, lalu tekan Terbang](docs/layar.jpg)

## Pasang di laptop

Ada dua cara. Pilih menurut kebutuhan:

| | **A. Simulator saja** | **B. Simulator + pickup otonom** |
|---|---|---|
| Untuk | melatih terbang, pickup manual, dan drop | semua itu, dan drone mengambil payload sendiri saat **T** ditekan |
| Yang diunduh | satu berkas, 3,9 MB | dua ZIP |
| Yang dipasang | tidak ada | Python dan paketnya, otomatis, sekitar 5 menit |
| Laptop | apa saja yang punya Chrome atau Edge | Windows 10 atau 11 64-bit, dengan Chrome atau Edge |

### A. Simulator saja

1. **[Unduh SIMULATOR.html](https://github.com/alviiaannnn/safmc2027-simulator/releases/latest/download/SIMULATOR.html)**.
2. Buka folder Unduhan (Downloads), lalu klik dua kali `SIMULATOR.html`.
3. Kalau yang terbuka bukan Chrome atau Edge: klik kanan berkasnya, pilih **Buka dengan**, lalu **Google Chrome**.
4. Pilih latihan, lalu tekan **Terbang**. Tanpa radio pun bisa, lihat [tombol keyboard](#tanpa-radio).

Sesudah terunduh, simulator jalan tanpa internet. Berkasnya boleh dipindah, disalin ke flashdisk, atau dikirim lewat WhatsApp.

### B. Simulator + pickup otonom

1. Unduh kedua ZIP ini: **[simulator](https://github.com/alviiaannnn/safmc2027-simulator/archive/refs/heads/main.zip)** dan **[program pickup](https://github.com/alviiaannnn/safmc2027-pickup/archive/refs/heads/main.zip)**.
2. Ekstrak **keduanya ke tempat yang sama**: klik kanan tiap ZIP, pilih **Ekstrak Semua** (Extract All), lalu **Ekstrak**. Nama foldernya jangan diganti.
3. Buka folder `safmc2027-simulator-main`, lalu klik dua kali **`MULAI-SIMULATOR.bat`**. Bila Windows bertanya, pilih *More info → Run anyway*.
4. Pertama kali, Python dan paketnya dipasang dulu. Butuh internet, sekitar 5 menit, cukup sekali per laptop. Sesudah itu simulatornya terbuka sendiri di browser, dan berikutnya tanpa internet.
5. Periksa: di halaman Terbang harus tertulis **Tersambung ke program pickup**. Cara memakainya ada di [Payload diambil program pickup](#payload-diambil-program-pickup).

Jendela hitam yang muncul adalah program pickup. Biarkan terbuka selama latihan, dan tutup untuk berhenti.

**Untuk drone asli**, pakai `jalankan.bat` di folder program pickup, bukan berkas ini. Langkahnya ada di [README program pickup](https://github.com/alviiaannnn/safmc2027-pickup#readme).

### Memperbarui

- **Cara A:** unduh lagi lewat link yang sama. Setelan radio, angka drone, dan nilai tidak hilang selama laptop dan browsernya sama.
- **Cara B:** hapus kedua folder lama, lalu ulangi langkah B dari awal. Selalu perbarui **keduanya bersamaan**. Kalau folder program pickup yang lama juga dipakai untuk drone asli, baca dulu [cara memperbaruinya](https://github.com/alviiaannnn/safmc2027-pickup#memperbarui-dari-versi-sebelumnya).
- Setelan radio dan nilai di cara A dan B terpisah, jadi radio diatur sekali di masing-masing.
- Kalau alamat di browser bukan `127.0.0.1:8080` melainkan 8081 atau lebih, program lain sedang memakai 8080. Simulator tetap jalan, tetapi setelan radio tersimpan per alamat, jadi bisa terlihat kosong di sana.

**Tanpa mengunduh:** buka <https://claude.ai/artifact/B2ppG5xLd2d5tzwq1GNbD4>. Versinya lebih lama daripada berkas unduhan, belum ada drone 3 payload, dan browser bisa melarang radio di sana. Log dari link tersimpan sebagai `.txt`, dan halaman Log bisa membacanya.

**Laptop yang cukup:** Core i3 generasi 11 tanpa kartu grafis tambahan sudah 60 gambar per detik. Baru dicoba di Windows 11.

## Sambungkan radio

1. **Cabut baterai drone asli.** Radio tetap memancar saat dipakai di simulator, jadi saklar arm juga sampai ke drone.
2. Sambungkan RadioMaster Pocket ke laptop dengan kabel USB, lalu pilih **USB Joystick** di layar radio. Tidak perlu driver.
3. Buka simulator, lalu gerakkan satu stik supaya radio terbaca.
4. Buka halaman **Radio**. Gerakkan tiap stik dan saklar, dan cocokkan dengan batangnya.
5. Kembali ke halaman Terbang, tekan **Terbang**, turunkan gas, lalu nyalakan saklar arm.

Urutan kanalnya sudah mengikuti dump Betaflight tim:

| Kanal | Fungsi |
|---|---|
| CH1 sampai CH4 | roll, pitch, gas, yaw |
| CH5 | arm |
| CH6, CH7 | roda maju mundur (servo 1), roda belok (servo 2) |
| CH8, CH9 | magnet kiri, magnet kanan |
| CH10 | saklar trainer, hanya terpakai bila [program pickup](#payload-diambil-program-pickup) tersambung |
| CH11 | magnet tengah, hanya di [drone 3 payload](#ganti-drone) |

- Mengganti fungsi satu kanal: di halaman **Radio**, gerakkan stik atau saklarnya. Baris kanalnya menyala, lalu pilih fungsinya. Kalau fungsi itu sudah dipakai kanal lain, keduanya bertukar.
- Saklar yang tersisa bisa dipakai untuk **ganti kamera, ulang dari awal, ganti baterai di pantry**, atau **jeda**. Satu saklar juga bisa melepas **semua magnet sekaligus**.
- Pengaturan ini hanya berlaku di simulator. Radio dan Betaflight tidak berubah.
- Semua urutannya salah: tekan **Kenali stik satu per satu**, lalu ikuti sembilan langkahnya.
- Arahnya terbalik, atau magnet lepas saat saklar di posisi menahan: centang **Balik**.
- Servo 1 ternyata roda kiri dan servo 2 roda kanan: ganti **Isi servo roda** di halaman Drone.

Supaya radio tidak memancar sama sekali, gandakan model drone di radio, beri nama SIM, lalu matikan **Internal RF** dan **External RF** di salinan itu.

## Ganti drone

Di halaman **Drone**, pilih **2 payload** atau **3 payload**. Pilihannya diingat, dan tiap drone menyimpan ubahan angkanya sendiri. Kalau [program pickup](#payload-diambil-program-pickup) tersambung, sistem otonomnya ikut berganti.

Drone 3 payload punya bay tengah: CH11 di radio, **F** di keyboard. Bentuk mekanismenya dari CAD, tetapi beratnya (1,35 kg) masih perkiraan. Timbang drone jadinya, lalu isi di halaman yang sama.

## Tanpa radio

| Tombol | Fungsi |
|---|---|
| Spasi | arm, tekan lagi untuk mati |
| W S | naik, turun |
| A D | putar kiri, kanan |
| Panah | maju, mundur, geser |
| I K J L | roda maju, mundur, belok. Di lantai motor ikut mati supaya roda tidak selip |
| Q E | lepas atau tahan magnet kiri, kanan |
| F | lepas atau tahan magnet tengah, di drone 3 payload |
| C | ganti kamera: FPV, luar, atas. Di mode Kejutan hanya FPV |
| R | ulang dari awal |
| B | ganti baterai di pantry |
| Esc | jeda, dan simpan log penerbangan |
| T, X | bila program pickup tersambung: ambil payload yang diminta misi, batal |

Tiap tombol sama dengan stik yang didorong penuh. Panah memiringkan drone 30°, A dan D memutar 350° tiap detik.

- Panah ditahan 1 detik: drone melaju 3,7 m/s, lalu berhenti sekitar 2,4 m sesudah tombol dilepas.
- Panah diketuk: drone bergeser sekitar 3 cm.
- W dari lantai: 0,2 detik sampai setinggi 0,8 m, 0,5 detik 1,6 m. Mulai 0,6 detik drone melewati dinding.
- Di labirin, tekan sebentar lalu lepas.

Keyboard dibantu autopilot: saat tombol dilepas, drone mengerem sendiri dan menahan tingginya. Dengan radio, bantuan itu tidak ada. Jadi keyboard cocok untuk mengenal misi, bukan untuk melatih stik.

## Yang bisa dilatih

- **Latihan bebas** di semua arena.
- **Misi 15 menit** dengan wasit dan poin menurut buku aturan 2027.
- **Delapan latihan pendek** dengan nilai 0 sampai 100: melayang dan mendarat, mengambil dua beanbag, mengambil dua kubus, mengambil dua bola, drop ke kotak 1,4 m dan 0,7 m, drop satu sisi, rute labirin, pulang dengan baterai hampir habis.

Arena: buku aturan 2027, acak, arena 1 dan 2 dari rekaman 2026, atau denah baru dari `peta-labirin/peta.py` lewat "pilih berkas denah JSON". Mau berganti sendiri tiap terbang? Lihat [Kejutan](#kejutan-pilih-yang-diacak).

Untuk merasakan drone yang melemah, geser **Baterai saat mulai** ke 5 sampai 10%.

### Pesanan meja: diberi tahu atau dilihat dulu

Tiap meja saji minta **satu** payload, bola atau kubus. Nilai penuhnya 36 poin: 12 dari beanbag dan 4 dari tiap meja. Misi berakhir begitu keenam meja terisi, seperti di babak gugur (buku aturan halaman 13), jadi sisa beanbag harus masuk sebelum meja terakhir.

Di bawah **Misi 15 menit** ada dua pilihan:

- **Diberi tahu di awal.** Sebelum terbang muncul daftar yang harus diambil dan mejanya. Jam baru berjalan sesudah **Mulai** ditekan. Di lomba juga begitu: pesanan diumumkan di awal tiap ronde (buku aturan halaman 12).
- **Lihat dulu di ujung labirin.** Pilot harus terbang ke meja saji dan membacanya lewat kamera, dari jarak 4 m atau lebih dekat. Sebelum terbaca, di layar tertulis "?" dan kamera lain terkunci.

Warna meja saji: **hijau dengan lingkaran untuk bola, merah dengan kotak untuk kubus.** Warnanya sama dengan beanbag yang harus masuk dulu: satu beanbag hijau membuka satu **bola**, satu beanbag merah membuka satu **kubus** (buku aturan halaman 10 dan 12). Warna mejanya sendiri tidak disebut di buku aturan. Untuk menukar warna meja, ubah satu baris `WARNA_ISI` di `src/arena.js`.

### Tinggi terbang

Tinggi drone tidak dibatasi. Dinding arena 1,9 m, dan melewatinya boleh, tetapi dihitung:

- Kurang dari 15 cm lagi: layar memperingatkan.
- Pertama dan kedua kali: layar menyebut hitungannya, dan misi berjalan terus. Poin dan nilai tidak berkurang.
- Ketiga kali: misi atau latihan pendek berhenti dan **wajib diulang**. Hasilnya tidak dicatat.

Terus berada di atas dinding dihitung satu kali. Hitungannya bertambah lagi sesudah drone turun 10 cm di bawah tinggi dinding, lalu naik melewatinya. Latihan bebas tidak menghitung.

Di lomba tidak ada jatah seperti ini. Drone tidak boleh terbang di atas dinding (buku aturan 3.3.3 nomor 5), dan sejak kali pertama hukumannya terserah wasit, bisa didiskualifikasi (halaman 22).

### Mengambil payload

1. Mendarat di tengah zona payload, lalu **matikan arm**. Di keyboard, motor mati sendiri begitu tombol roda ditekan di lantai.
2. Luruskan clip hitamnya dengan tengah bay, lalu maju dengan roda. Meleset 15 mm atau miring 15 derajat biasanya masih menempel.
3. Begitu berbunyi klik dan drone tertahan, lepaskan roda. Kalau terus didorong, drone berputar 5 sampai 25 derajat ke sisi payload itu, lalu berhenti.
4. Mundur lurus dan ambil payload kedua di sisi lain, atau nyalakan arm lagi dan naik. Payload ikut, tatakannya tertinggal di lantai.

**Kenapa arm harus mati.** Selama arm menyala, FC memutar motor untuk meluruskan drone. Roda kehilangan tapak, lalu drone bergeser saat menyentuh clip. Pilot tiruan yang mencoba 20 kali dengan motor menyala hanya berhasil mengambil kubus 2 kali dan bola 3 kali. Dengan motor mati ia berhasil 20 kali untuk keduanya.

Kubus yang meleset lebih dari 20 mm ke arah tengah drone tertahan sekat tengah, lalu terguling kalau terus didorong. Beanbag yang diambil sangat menyerong bisa lepas saat drone mundur. Dalam kedua keadaan itu mundur, luruskan, lalu coba lagi.

### Payload diambil program pickup

Simulator bisa disambungkan ke [program pickup semi-otonom](https://github.com/alviiaannnn/safmc2027-pickup). Pilot terbang dan mendarat, lalu menekan **T** atau menyalakan saklar trainer di radio. Selebihnya dikerjakan program itu:

- **Misinya tersusun dari kombinasi enam meja saji.** Beanbag sewarna diambil dulu, dilanjutkan kubus atau bolanya, sampai semua meja selesai. Begitu payload dilepas di udara, misinya maju sendiri ke tahap berikutnya.
- **Pilot diperingatkan bila salah tempat.** Kalau yang terlihat di depan drone bukan yang diminta misi, drone tidak bergerak.
- **Kombinasinya bisa diketik sendiri** di arahan misi, sebelum menekan **Mulai**. Meja di arena ikut berubah, letaknya tetap. Kombinasi itu dipakai terus sampai diganti, juga kalau diketik di halaman **Pickup** di menu. Kalau **Kejutan** mengacak meja saji, ketikan hanya berlaku untuk misi itu, dan misi berikutnya diundi lagi.

Halaman **Pickup** muncul di menu bila programnya tersambung. Keduanya dibuka bersama lewat `MULAI-SIMULATOR.bat`, lihat [cara memasangnya](#b-simulator--pickup-otonom). Cara memakainya ada [di sana](https://github.com/alviiaannnn/safmc2027-pickup#latihan-bersama-simulator-pilot). Dibuka langsung atau lewat link, simulator jalan seperti biasa tanpa program itu.

### Kejutan: pilih yang diacak

Tanpa **Kejutan** tidak ada yang diacak. Centang di halaman Terbang, lalu pilih apa saja yang baru setiap kali **Terbang** ditekan. Ketiganya berdiri sendiri, jadi boleh satu, dua, atau semuanya:

| Pilihan | Dicentang | Tidak dicentang |
|---|---|---|
| **Arena** | Labirin baru | Arena yang dipilih di daftar |
| **Kotak drop** | Kotak hijau dan merah pindah di dalam daerahnya. Es krim dan oven bisa bertukar sisi, bersama bola dan kubusnya | Tempatnya tetap |
| **Meja saji** | Keenam meja pindah di dalam daerahnya: berjajar, bergerombol, atau terpencar. Pesanannya diundi, dan ke-64 kombinasinya sama seringnya muncul | Tempatnya tetap, dan pesanannya sama seperti misi terakhir |

- Kalau labirinnya baru, kotak dan meja yang tidak dicentang ada di tempatnya menurut buku aturan.
- Pilot tidak diberi tahu. Yang diacak tidak tampak di **Lihat peta**, dan saat terbang hanya ada kamera FPV.
- Selama pilihan pesanan meja belum pernah disentuh, misi yang meja sajinya diacak memakai **Lihat dulu di ujung labirin**.
- Sesudah selesai, petanya terbuka bersama jalur yang baru diterbangi. Untuk berhenti lebih awal, tekan Esc, lalu **Selesai, buka peta**. **Ulangi yang ini** menerbangi letak yang sama.
- Nilainya dicatat terpisah dari latihan biasa.

Berlaku untuk latihan bebas, misi, rute labirin, dan drop ke kotak. Latihan drop tidak punya pilihan: isi bay dan letak kotaknya berganti sekaligus, dan isi baynya disebut saat mulai karena tidak terlihat dari kamera. Di arena rekaman 2026 kotaknya tetap di tempat, yang bertukar warnanya.

Di lomba, denah buku aturan hanya ilustrasi yang bisa berubah (halaman 11), dan kombinasi meja berganti tiap ronde (halaman 12).

## Menyamakan dengan drone asli

Kerjakan berurutan. Yang pertama paling berpengaruh.

1. **Timbang.** Isi berat siap terbang, baterai, dan tiap payload di halaman **Drone**. Payload ditimbang bersama clip dan plastiknya, tanpa tatakan, karena tatakan tidak ikut terbang. Angka bertanda "perkiraan" belum pernah diukur.
2. **Unggah log Blackbox** di halaman **Log**. Simulator membaca berkas `.BBL`, memutar ulang gerakan stiknya, dan menggambar drone asli di atas simulator. Dari log itu ia mengukur berat, kelembaman, hambatan baterai, dan goyangan. Tekan **Pakai angka dari log** kalau hasilnya masuk akal. Kalau berat sudah ditimbang, centang kotaknya dulu supaya yang diukur gaya dorong motornya.
3. **Setel PID** di halaman **PID**. Ubah angkanya, lihat grafiknya, tekan **Pakai di simulator**, lalu terbang. **Buat perintah untuk FC** menulis baris yang ditempel di tab CLI Betaflight. Sebaliknya, `dump`, `diff all`, atau beberapa baris `set` dari FC bisa ditempel lalu dibaca.

Cara merekam log yang bagus: terbang 2 sampai 3 menit tanpa payload. Melayang diam 20 detik, gerakkan stik pendek dan cepat ke empat arah, lalu naikkan gas sebentar beberapa kali.

**Tatakan bola.** Tatakan di simulator sama bentuknya dengan cetakan baru `Tatakan_bola_91.stl` (di folder `Meknisme 2027` milik tim): bulat 91 mm, bibir depan 11 mm, samping 34 mm, belakang 58 mm. Tatakan lama (`Body3.stl`) lebarnya 94,4 mm dengan sisi lurus, sedangkan bay hanya 94,8 mm. Tatakan itu terjepit begitu drone miring sekitar 10 derajat, walau di kamera bolanya terlihat pas. Selama tatakan lama masih dipakai, bola di drone asli lebih susah masuk daripada saat latihan.

Simulator tidak punya getaran rangka dan panas motor, jadi PID tinggi terlihat lebih aman daripada aslinya. Di drone asli naikkan sedikit demi sedikit, lalu raba motornya sesudah mendarat.

## Membawa setelan ke laptop lain

Setelan radio, angka drone, dan catatan nilai tersimpan di laptop masing-masing. Untuk membawa angka drone, tekan **Simpan ke berkas** di halaman Drone, lalu **Buka berkas** di laptop tujuan.

## Kalau ada masalah

| Gejala | Yang dicoba |
|---|---|
| Yang terbuka hanya tulisan kode | Berkasnya terbuka di Notepad. Klik kanan, **Buka dengan**, lalu Chrome atau Edge |
| "Simulator tidak bisa mulai" | Perbarui Chrome atau Edge, dan nyalakan akselerasi grafis di setelan browser |
| Radio belum terbaca | Gerakkan stik sesudah halaman terbuka. Ganti kabel; kabel yang hanya untuk mengisi daya tidak bisa. Pilih lagi USB Joystick di radio |
| Radio dilarang di halaman dari link | Buka `SIMULATOR.html` langsung dari laptop |
| `MULAI-SIMULATOR.bat`: "Program pickup tidak ada di sebelah folder ini" | Ekstrak ZIP program pickup ke tempat yang sama, dan jangan ganti nama foldernya |
| `MULAI-SIMULATOR.bat`: pemasangan gagal | Periksa internet, lalu klik dua kali lagi. Kalau Python yang gagal, pasang Python 3.11 64-bit dari python.org dulu |
| "Pickup otonom tidak aktif" | `SIMULATOR.html` dibuka langsung. Tutup, lalu buka lewat `MULAI-SIMULATOR.bat` |
| "Program pickup tidak menjawab" | Jendela hitamnya tertutup. Klik dua kali `MULAI-SIMULATOR.bat` lagi |
| Tidak bisa arm | Alasannya tertulis di layar. Biasanya gas belum di bawah, atau saklar arm sudah menyala sejak awal |
| Gambar patah-patah | Halaman Layar, mutu Rendah. Sambungkan pengisi daya laptop dan tutup program lain |
| "Simulator berhenti" | Tekan Ulangi. Kalau muncul lagi, muat ulang halamannya dengan F5 |
| Log tidak bisa dipakai | Ambil dengan Save Flash to File di tab Blackbox Betaflight, bukan dari tab CLI |

## Untuk yang mengembangkan

| Berkas | Isinya |
|---|---|
| `drone.json` | semua angka drone, dengan asal tiap angka |
| `src/drone3.json`, `src/cad3.json` | angka drone 3 payload yang berbeda dari `drone.json`, dan bentuknya dari CAD |
| `src/` | kode; `terbang.js` = motor, baterai, Betaflight; `dunia.js` = roda, magnet, payload; `sambungan.js` = sambungan ke program pickup dan program pemetaan labirin |
| `MULAI-SIMULATOR.bat` | membuka simulator bersama program pickup |
| `buat.mjs` | membuat `SIMULATOR.html` |
| `uji.mjs` | semua pemeriksaan otomatis, sekitar 12 menit; butuh Windows dan Chrome. Bagian `sistem`, `sambungan`, dan `ronda` dilewati bila program pickup tidak ada di folder sebelah bernama `semi-otonom-drone` |
| `alat/` | pembuat tabel magnet dan bentuk CAD; hasilnya sudah ada di `src/`. `magnet.py` membutuhkan [safmc2027-pickup](https://github.com/alviiaannnn/safmc2027-pickup) di folder sebelah bernama `semi-otonom-drone` |

Butuh [Node](https://nodejs.org) 22. Sekali saja: `npm install`. Sesudah mengubah sesuatu:

```powershell
node buat.mjs
```

```powershell
node uji.mjs
```

Satu bagian saja: `node uji.mjs dunia` (nama lainnya ada di `uji.mjs`).

Tombol unduh di atas mengambil berkas dari rilis terakhir, jadi sesudah `git push` buat rilis baru:

```powershell
gh release create v1.1 SIMULATOR.html --title "v1.1" --notes "Isi perubahannya"
```

Pustaka di dalamnya: three.js (MIT) dan Rapier (Apache-2.0). Teks lisensinya di [LISENSI-PUSTAKA.txt](LISENSI-PUSTAKA.txt).
