/* AIQAP — settings you can change without touching the rest of the code.

   НҰСҚАУЛЫҚ ВИДЕО (басты бетте көрінеді). Әр тіл үшін мынаны жаз:
     • тек бір дерек:  '/assets/guide-kk.mp4'  (өз файлың, public/assets/ папкасында)  НЕМЕСЕ  YouTube коды / сілтемесі
     • тізім:  ['/assets/guide-kk.mp4', 'YouTubeКоды']  — алдымен өз файлың ойнайды, ол жоқ болса немесе ашылмаса YouTube көрсетіледі.
   Бос қалдырсаң, бет ашылғанда видео блогы көрінбейді. Басқа тілде видео болмаса, бар тілдегісі көрсетіледі.
   Өз файлың үшін: mp4 (H.264 + AAC), 720p, 10–15 МБ-қа дейін; GitHub-қа браузер арқылы 25 МБ-қа дейін жүктеуге болады.

   ВИДЕОИНСТРУКЦИЯ: строка или список. Путь к своему mp4 (/assets/guide-kk.mp4) показывается первым; YouTube — запасной вариант.
   VIDEO GUIDE: a string or a list. Your own mp4 (/assets/guide-kk.mp4) plays first; YouTube is the fallback. An empty value hides the block. */
window.AIQAP_VIDEOS = {
  kk: ['/assets/guide-kk.mp4', 'Bde9ghA8ZQo'],
  ru: '',
  en: ''
};
