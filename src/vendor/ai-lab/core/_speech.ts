import type { SupertonicLanguage } from './_catalog';
import { SPEECH_SAMPLES } from './_catalog';

// A parallel passage makes the sound of each language easy to compare without translation at runtime.
export const languageSamples: Record<SupertonicLanguage, string> = {
  ar: 'فاتنا آخر قطار. هل نعود إلى البيت سيرًا على الأقدام؟ انظر، لقد بدأ الثلج يتساقط!',
  bg: 'Изпуснахме последния влак. Да се приберем ли пеша? Виж, заваля сняг!',
  cs: 'Ujel nám poslední vlak. Půjdeme domů pěšky? Podívej, začalo sněžit!',
  da: 'Vi nåede ikke det sidste tog. Skal vi gå hjem? Se, det er begyndt at sne!',
  de: 'Wir haben den letzten Zug verpasst. Gehen wir zu Fuß nach Hause? Schau mal, es hat angefangen zu schneien!',
  el: 'Χάσαμε το τελευταίο τρένο. Πάμε με τα πόδια στο σπίτι; Κοίτα, άρχισε να χιονίζει!',
  en: 'We missed the last train. Shall we walk home? Look, it’s starting to snow!',
  es: 'Perdimos el último tren. ¿Volvemos a casa andando? ¡Mira, está empezando a nevar!',
  et: 'Jäime viimasest rongist maha. Kas läheme jalgsi koju? Vaata, lund hakkas sadama!',
  fi: 'Myöhästyimme viimeisestä junasta. Kävelläänkö kotiin? Katso, alkoi sataa lunta!',
  fr: 'On a raté le dernier train. On rentre à pied ? Regarde, il commence à neiger !',
  hi: 'हमारी आखिरी ट्रेन छूट गई। क्या हम पैदल घर चलें? देखो, बर्फ़ गिरने लगी है!',
  hr: 'Propustili smo zadnji vlak. Hoćemo li pješice kući? Gle, počeo je padati snijeg!',
  hu: 'Lekéstük az utolsó vonatot. Hazasétálunk? Nézd, elkezdett havazni!',
  id: 'Kita ketinggalan kereta terakhir. Bagaimana kalau kita jalan kaki pulang? Lihat, salju mulai turun!',
  it: 'Abbiamo perso l’ultimo treno. Torniamo a casa a piedi? Guarda, comincia a nevicare!',
  ja: '終電、逃しちゃったね。歩いて帰ろうか？あっ、見て、雪が降ってきたよ！',
  ko: '우리 막차를 놓쳤네. 집까지 걸어갈까? 저기 봐, 눈이 오기 시작했어!',
  lt: 'Pavėlavome į paskutinį traukinį. Gal eikime namo pėsčiomis? Žiūrėk, pradėjo snigti!',
  lv: 'Mēs nokavējām pēdējo vilcienu. Varbūt ejam mājās kājām? Skaties, sāk snigt!',
  nl: 'We hebben de laatste trein gemist. Zullen we naar huis lopen? Kijk, het begint te sneeuwen!',
  pl: 'Spóźniliśmy się na ostatni pociąg. Wracamy do domu pieszo? Patrz, zaczął padać śnieg!',
  pt: 'Perdemos o último trem. Vamos para casa a pé? Olha, começou a nevar!',
  ro: 'Am pierdut ultimul tren. Mergem acasă pe jos? Uite, a început să ningă!',
  ru: 'Мы опоздали на последний поезд. Пойдём домой пешком? Смотри, пошёл снег!',
  sk: 'Ušiel nám posledný vlak. Pôjdeme domov pešo? Pozri, začalo snežiť!',
  sl: 'Zamudila sva zadnji vlak. Greva domov peš? Poglej, snežiti je začelo!',
  sv: 'Vi missade sista tåget. Ska vi gå hem? Titta, det har börjat snöa!',
  tr: 'Son treni kaçırdık. Eve yürüyerek dönelim mi? Bak, kar yağmaya başladı!',
  uk: 'Ми запізнилися на останній потяг. Підемо додому пішки? Дивись, пішов сніг!',
  vi: 'Chúng ta lỡ chuyến tàu cuối rồi. Mình đi bộ về nhà nhé? Nhìn kìa, tuyết bắt đầu rơi rồi!',
};

export function isSpeechSample(text: string) {
  return SPEECH_SAMPLES.some(sample => sample.text === text) || Object.values(languageSamples).includes(text);
}
