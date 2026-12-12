import type {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MemoryItem,
  StoryChapter,
} from '../types.ts';

export const COVER_BOOK_PHOTO = '/assets/aistudio/image_ca6b651e.png';

export const PRESET_GALLERY_IMAGES = [
  {
    label: 'Sampul Album Rombongan di Masjid Quba',
    url: '/assets/aistudio/image_ca6b651e.png',
  },
  {
    label: 'Pelataran Masjid Nabawi — Madinah',
    url: '/src/assets/images/masjid_nabawi_madinah_1797058373634.jpg',
  },
  {
    label: "Ka'bah & Masjidil Haram — Makkah",
    url: '/src/assets/images/kaaba_masjidil_haram_1797058374214.jpg',
  },
  {
    label: 'Pegunungan & Taman Mawar — Ziarah Thaif',
    url: '/src/assets/images/thaif_mountains_ziarah_1797058374279.jpg',
  },
  {
    label: 'Masjid Quba di Pagi Hari — Madinah',
    url: '/src/assets/images/masjid_quba_morning_1797058372972.jpg',
  },
  {
    label: 'Jabal Rahmah — Padang Arafah',
    url: '/src/assets/images/jabal_rahmah_arafah_1797058375496.jpg',
  },
  {
    label: 'Logo Aminin Travel Haji & Umroh',
    url: '/assets/aistudio/image_de213b1a.png',
  },
  {
    label: 'Banner PT. Aminin Travel Indonesia',
    url: '/assets/aistudio/image_b977df81.png',
  },
];

export const DEFAULT_ALBUM_SETTINGS: AlbumSettings = {
  id: 'main',
  brandName: 'Umroh Ibu Marsah',
  title: 'Umroh Ibu Marsah di Tanah Suci',
  subtitle: 'Album Kenangan Perjalanan Suci',
  tagline: 'Setiap langkah adalah doa, setiap momen menjadi kenangan.',
  description:
    'Dokumentasi pribadi foto, video, dan cerita kenangan perjalanan ibadah Umroh Plus Ziarah Thaif Ibu Marsah bersama Aminin Travel Indonesia.',
  travelPartner: 'Aminin Travel Indonesia',
  departureRange: '8 - 12 Desember 2026',
  hijriYear: '1448 H',
  routeSummary: 'Madinah · Makkah · Thaif',
  coverImageUrl: COVER_BOOK_PHOTO,
  heroPrimaryCta: 'Jelajahi Foto & Video',
  heroSecondaryCta: 'Putar Video Kenangan',
  galleryEyebrow: 'Dokumentasi Visual · Foto & Video',
  galleryTitle: 'Galeri Foto & Video Tanah Suci',
  galleryIntro:
    'Kumpulan potret dan rekaman video pilihan yang merekam keharuan ibadah serta kebersamaan sepanjang perjalanan suci.',
  storyEyebrow: 'Jurnal Hati · Catatan Perjalanan',
  storyTitle: 'Cerita di Balik Setiap Langkah',
  storyIntro:
    'Kisah dan renungan spiritual yang dirangkai dari hari ke hari selama berada di Madinah, Makkah, hingga pegunungan Thaif.',
  itineraryEyebrow: 'Kronologi Ibadah · 8 - 12 Desember 2026',
  itineraryTitle: 'Jejak Perjalanan 5 Hari',
  itineraryIntro:
    'Rangkaian jadwal ibadah, ziarah bersejarah, dan catatan singkat setiap harinya bersama rombongan Aminin Travel Indonesia.',
  prayerEyebrow: 'Buku Tamu & Doa Keluarga',
  prayerTitle: 'Kirimkan Doa & Ucapan',
  prayerIntro:
    'Titipkan untaian doa, rasa syukur, atau pesan hangat untuk Ibu Marsah yang akan tersimpan di dalam album kenangan ini.',
  prayerListTitle: 'Doa yang Telah Tertulis',
  footerNote: '© 2026 Umroh Ibu Marsah di Tanah Suci · Aminin Travel Indonesia',
  narratives: [
    {
      id: 'nar-01-prakata',
      eyebrow: 'Prakata Keluarga',
      heading: 'Rasa Syukur atas Panggilan ke Baitullah',
      body: 'Segala puji bagi Allah SWT yang telah melimpahkan kesehatan, kelancaran, dan ketenangan hati kepada Ibu Marsah selama menunaikan ibadah Umroh Plus Ziarah Thaif. Semoga setiap langkah, doa, dan sujud di Tanah Suci menjadi amal jariyah yang penuh keberkahan bagi seluruh keluarga.',
    },
  ],
  isPublished: true,
  updatedBy: 'admin',
};

export const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-00-video-kilas-balik',
    title: 'Video Kilas Balik Perjalanan Suci (8–12 Des 2026)',
    mediaType: 'video',
    mediaUrl: 'recap://umroh-ibu-marsah',
    thumbnailUrl: COVER_BOOK_PHOTO,
    location: 'Perjalanan',
    dayNumber: 1,
    capturedDate: '8–12 Des 2026',
    caption:
      'Tayangan video kilas balik momen-momen terbaik Umroh Ibu Marsah dari Madinah Al-Munawwarah, Masjidil Haram Makkah, hingga sejuknya pegunungan Thaif.',
    cameraNote: 'Video Kompilasi · 5 Hari Perjalanan',
    isFeatured: true,
    isPublished: true,
    authorId: 'admin',
  },
  {
    id: 'mem-01-masjid-nabawi',
    title: 'Senja Teduh di Pelataran Masjid Nabawi',
    mediaType: 'photo',
    mediaUrl: '/src/assets/images/masjid_nabawi_madinah_1797058373634.jpg',
    thumbnailUrl: '/src/assets/images/masjid_nabawi_madinah_1797058373634.jpg',
    location: 'Madinah',
    dayNumber: 1,
    capturedDate: '8 Des 2026',
    caption:
      'Payung-payung raksasa Masjid Nabawi mulai menutup perlahan menjelang Maghrib. Hati terasa begitu tenang menatap Kubah Hijau dari pelataran marmer yang sejuk.',
    cameraNote: 'Madinah Al-Munawwarah · 17:15 WAS',
    isFeatured: true,
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'mem-02-kaaba-haram',
    title: 'Menatap Baitullah dari Masjidil Haram',
    mediaType: 'photo',
    mediaUrl: '/src/assets/images/kaaba_masjidil_haram_1797058374214.jpg',
    thumbnailUrl: '/src/assets/images/kaaba_masjidil_haram_1797058374214.jpg',
    location: 'Makkah',
    dayNumber: 3,
    capturedDate: '10 Des 2026',
    caption:
      "Momen pertama kali menjejakkan kaki di pelataran Mataf dan melihat Ka'bah secara langsung. Air mata syukur tak terbendung di setiap putaran Thawaf.",
    cameraNote: 'Masjidil Haram · 19:40 WAS',
    isFeatured: true,
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'mem-03-ziarah-thaif',
    title: 'Udara Sejuk Pegunungan & Kebun Mawar Thaif',
    mediaType: 'photo',
    mediaUrl: '/src/assets/images/thaif_mountains_ziarah_1797058374279.jpg',
    thumbnailUrl: '/src/assets/images/thaif_mountains_ziarah_1797058374279.jpg',
    location: 'Thaif',
    dayNumber: 4,
    capturedDate: '11 Des 2026',
    caption:
      'Perjalanan ziarah menuju dataran tinggi Thaif yang sejuk, mengenang keteguhan dakwah Rasulullah SAW sembari menikmati pemandangan lembah berkabut.',
    cameraNote: 'Al-Hada, Thaif · 15:30 WAS',
    isFeatured: false,
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'mem-04-masjid-quba',
    title: 'Shalat Dhuha Bersama di Masjid Quba',
    mediaType: 'photo',
    mediaUrl: '/src/assets/images/masjid_quba_morning_1797058372972.jpg',
    thumbnailUrl: '/src/assets/images/masjid_quba_morning_1797058372972.jpg',
    location: 'Madinah',
    dayNumber: 2,
    capturedDate: '9 Des 2026',
    caption:
      'Berangkat pagi-pagi dari hotel dalam keadaan berwudhu menuju masjid pertama yang dibangun dalam sejarah Islam. Suasana pagi begitu damai di antara pohon kurma.',
    cameraNote: 'Masjid Quba · 07:45 WAS',
    isFeatured: false,
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'mem-05-jabal-rahmah',
    title: 'Jabal Rahmah & Doa Keluarga di Arafah',
    mediaType: 'photo',
    mediaUrl: '/src/assets/images/jabal_rahmah_arafah_1797058375496.jpg',
    thumbnailUrl: '/src/assets/images/jabal_rahmah_arafah_1797058375496.jpg',
    location: 'Makkah',
    dayNumber: 4,
    capturedDate: '11 Des 2026',
    caption:
      'Memanjatkan doa-doa terbaik untuk seluruh anak, cucu, dan keluarga tercinta di tanah air dari kaki bukit Jabal Rahmah yang penuh berkah.',
    cameraNote: 'Padang Arafah · 10:15 WAS',
    isFeatured: false,
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'mem-06-album-rombongan',
    title: 'Foto Bersama Rombongan Aminin Travel Indonesia',
    mediaType: 'photo',
    mediaUrl: COVER_BOOK_PHOTO,
    thumbnailUrl: COVER_BOOK_PHOTO,
    location: 'Madinah',
    dayNumber: 2,
    capturedDate: '9 Des 2026',
    caption:
      'Kebersamaan penuh kehangatan jamaah Umroh Plus Ziarah Thaif keberangkatan 8 – 12 Desember 2026 bersama pembimbing ibadah di pelataran Masjid Quba.',
    cameraNote: 'Dokumentasi Rombongan · 08:20 WAS',
    isFeatured: false,
    isPublished: true,
    authorId: 'default',
  },
];

export const DEFAULT_STORIES: StoryChapter[] = [
  {
    id: 'story-01-madinah',
    chapterNumber: 1,
    title: 'Langkah Pertama di Kota Penuh Cahaya',
    location: 'Madinah Al-Munawwarah',
    dayRange: '8 – 9 Des 2026 (Hari 1 – 2)',
    excerpt:
      'Saat roda pesawat menyentuh tanah Hijaz pada 8 Desember 2026 dan bus perlahan memasuki Madinah, rasa syukur mengalir begitu dalam.',
    content:
      'Perjalanan dimulai pada 8 Desember 2026 dengan niat yang tulus dan doa restu keluarga dari rumah. Ketika pertama kali melangkahkan kaki ke pelataran Masjid Nabawi, udara sejuk Desember menyapa dengan kelembutan yang sulit dilukiskan dengan kata-kata.\n\nDi bawah payung-payung megah Masjid Nabawi, setiap lantunan shalawat terasa begitu dekat. Momen memasuki Raudhah menjadi salah satu kenangan paling menggetarkan hati—kesempatan untuk bersujud tenang dan menitipkan seluruh doa untuk keluarga tercinta.',
    coverImageUrl: '/src/assets/images/masjid_nabawi_madinah_1797058373634.jpg',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'story-02-quba',
    chapterNumber: 2,
    title: 'Pagi yang Damai di Masjid Quba & Kebun Kurma',
    location: 'Masjid Quba, Madinah',
    dayRange: '9 Des 2026 (Hari 2)',
    excerpt:
      'Berangkat dari hotel dalam keadaan berwudhu, menunaikan shalat dua rakaat yang nilainya setara dengan ibadah umroh.',
    content:
      'Pagi hari kedua diisi dengan ziarah kota Madinah bersama seluruh rombongan Aminin Travel Indonesia. Masjid Quba berdiri anggun dengan kubah putihnya yang memantulkan cahaya mentari pagi.\n\nSetelah menunaikan shalat sunnah dan berfoto bersama keluarga besar rombongan, kami mengunjungi kebun kurma Ajwa dan mengenang perjuangan para sahabat di Jabal Uhud. Kebersamaan antarjamaah terasa seperti keluarga sendiri.',
    coverImageUrl: '/src/assets/images/masjid_quba_morning_1797058372972.jpg',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'story-03-makkah',
    chapterNumber: 3,
    title: 'Baitullah: Air Mata Syukur di Tengah Thawaf',
    location: 'Makkah Al-Mukarramah',
    dayRange: '10 Des 2026 (Hari 3)',
    excerpt:
      'Mengambil miqat di Bir Ali dengan pakaian ihram putih, melantunkan talbiyah sepanjang jalan menuju Makkah.',
    content:
      "Ketika rombongan memasuki pintu Masjidil Haram pada hari ketiga dan Ka'bah terlihat untuk pertama kalinya di depan mata, segala penat perjalanan seketika sirna. Di bawah cahaya lampu pelataran Mataf, tujuh putaran Thawaf dan tujuh lintasan Sa'i antara Shafa dan Marwah dijalani dengan penuh kekhusyukan.\n\nSetiap doa yang dititipkan oleh anak, menantu, cucu, serta sahabat satu per satu dilangitkan di Multazam dan Hijr Ismail.",
    coverImageUrl: '/src/assets/images/kaaba_masjidil_haram_1797058374214.jpg',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'story-04-thaif',
    chapterNumber: 4,
    title: 'Ziarah Thaif & Pulang Membawa Ketenangan',
    location: 'Kota Thaif & Jeddah',
    dayRange: '11 – 12 Des 2026 (Hari 4 – 5)',
    excerpt:
      'Menyusuri jalan berkelok menuju pegunungan Thaif yang sejuk, meresapi kisah kesabaran dan kasih sayang Rasulullah SAW.',
    content:
      "Perjalanan ke Thaif menyuguhkan pemandangan pegunungan batu granit yang megah dan kebun mawar yang harum. Di kota yang sejuk ini, kami berziarah ke Masjid Abdullah bin Abbas dan mengenang betapa agungnya akhlak Rasulullah SAW saat berdakwah.\n\nMenjelang kepulangan ke tanah air pada 12 Desember 2026 setelah Thawaf Wada', hati dipenuhi harapan agar seluruh rangkaian ibadah diterima Allah SWT sebagai Umroh yang Mabrurah, dan semoga keluarga kelak dipanggil kembali ke Tanah Suci.",
    coverImageUrl: '/src/assets/images/thaif_mountains_ziarah_1797058374279.jpg',
    isPublished: true,
    authorId: 'default',
  },
];

export const DEFAULT_ITINERARY: ItineraryDay[] = [
  {
    id: 'day-01',
    dayNumber: 1,
    dateLabel: '8 Des 2026',
    hijriLabel: '28 Jumadil Akhir 1448 H',
    city: 'Jakarta → Madinah',
    title: 'Keberangkatan & Senja Pertama di Masjid Nabawi',
    activities:
      'Berkumpul bersama rombongan Aminin Travel Indonesia, penerbangan menuju Madinah Al-Munawwarah, check-in hotel, serta shalat berjamaah Maghrib dan Isya perdana di Masjid Nabawi.',
    reflection: 'Langkah awal 8 Desember yang penuh haru dan syukur atas panggilan Allah SWT.',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'day-02',
    dayNumber: 2,
    dateLabel: '9 Des 2026',
    hijriLabel: '29 Jumadil Akhir 1448 H',
    city: 'Madinah',
    title: 'Ziarah Raudhah, Masjid Quba & Kebun Kurma',
    activities:
      'Ziarah penuh kekhusyukan di Raudhah Al-Syarifah, dilanjutkan shalat Dhuha di Masjid Quba, foto kebersamaan rombongan, ziarah Jabal Uhud, Masjid Qiblatain, dan singgah di kebun kurma Madinah.',
    reflection: 'Ketenangan batin yang tak ternilai di taman surga dan masjid pertama dalam Islam.',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'day-03',
    dayNumber: 3,
    dateLabel: '10 Des 2026',
    hijriLabel: '1 Rajab 1448 H',
    city: 'Madinah → Makkah',
    title: 'Miqat di Bir Ali & Ibadah Umroh di Masjidil Haram',
    activities:
      "Persiapan ihram, mengambil miqat di Masjid Dzulhulaifah (Bir Ali), perjalanan menuju Makkah Al-Mukarramah, serta menunaikan rangkaian Thawaf, Sa'i, dan Tahallul dengan khusyuk.",
    reflection: 'Lelah perjalanan sirna seketika saat menatap Baitullah secara langsung.',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'day-04',
    dayNumber: 4,
    dateLabel: '11 Des 2026',
    hijriLabel: '2 Rajab 1448 H',
    city: 'Arafah & Thaif',
    title: 'Ziarah Jabal Rahmah & Kota Sejuk Pegunungan Thaif',
    activities:
      'Mengunjungi Padang Arafah, Jabal Rahmah, Muzdalifah, dan Mina, lalu melanjutkan perjalanan ziarah ke dataran tinggi Thaif, Masjid Abdullah bin Abbas, serta penyulingan mawar Thaif.',
    reflection: 'Menitipkan doa terbaik untuk seluruh anak, cucu, dan keluarga tercinta.',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'day-05',
    dayNumber: 5,
    dateLabel: '12 Des 2026',
    hijriLabel: '3 Rajab 1448 H',
    city: 'Makkah → Jeddah → Indonesia',
    title: "Thawaf Wada' & Kepulangan ke Tanah Air",
    activities:
      "Menunaikan Thawaf Wada' penuh haru di Masjidil Haram sebelum bertolak menuju Jeddah, singgah di Corniche Jeddah, lalu penerbangan kembali ke tanah air membawa kenangan abadi.",
    reflection: 'Alhamdulillah, kembali pulang pada 12 Desember dengan hati yang tenang dan bersyukur.',
    isPublished: true,
    authorId: 'default',
  },
];

export const DEFAULT_PRAYERS: FamilyPrayer[] = [
  {
    id: 'prayer-01',
    senderName: 'Keluarga Besar di Rumah',
    relation: 'Anak & Cucu',
    message:
      'Alhamdulillah Ibu diberikan kesehatan dan kelancaran selama menjalani ibadah Umroh Plus Ziarah Thaif pada 8–12 Desember 2026. Semoga menjadi Umroh yang Mabrurah, penuh keberkahan, dan kenangan ini selalu menghangatkan hati kita semua.',
    isPublished: true,
    authorId: 'default',
  },
  {
    id: 'prayer-02',
    senderName: 'Rombongan Aminin Travel',
    relation: 'Sahabat Jamaah',
    message:
      'Terima kasih Ibu Marsah atas kebersamaan dan kehangatan selama di Madinah, Makkah, hingga Thaif. Semoga silaturahmi kita terus terjaga dan dipanggil kembali ke Baitullah.',
    isPublished: true,
    authorId: 'default',
  },
];
