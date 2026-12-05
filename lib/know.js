// محتوى علمي/تثقيفي: ٤ رسائل في اليوم موزعة، كل واحدة قصيرة وليها مصدر (ويكيبيديا العربية).
// مفيش تكرار: كل عنوان بيتسجل في state.know_seen قبل الإرسال.
import { getJson, esc, escAttr } from './util.js';

const AR = 'https://ar.wikipedia.org';
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');
const BAD = /هذه المقالة|بحاجة إلى مصادر|بحاجة لمصادر|يتيمة|تحتاج إلى|مصادر موثوقة|مقالة غير|تحتوي على/;

function norm(s) {
  return String(s || '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
export const keyOf = t => norm(t);

// مواعيد الرسايل (توقيت القاهرة) — كل موعد لموضوعه
export const SLOTS = [
  { h: 10, m: 0, topic: 'design' },
  { h: 13, m: 30, topic: 'product' },
  { h: 17, m: 30, topic: 'tech' },
  { h: 21, m: 30, topic: 'science' },
];

// عناوين متحقق منها على ويكيبيديا العربية (كلها بترجّع ملخص كويس)
export const TOPICS = {
  design: {
    icon: '🎨', ar: 'تصميم وUI/UX',
    titles: ['تصميم', 'تصميم الرسوميات', 'تصميم التفاعل', 'تصميم تجربة المستخدم', 'تصميم واجهة المستخدم',
      'قابلية الاستخدام', 'إتاحة', 'إدراك بصري', 'نظرية الألوان', 'قانون هيك', 'اختبار أ-ب',
      'تصميم مواقع الويب', 'واجهة مستخدم رسومية', 'مخطط بياني', 'تصميم المعلومات', 'تصميم داخلي',
      'تجربة المستخدم', 'واقع معزز', 'واقع افتراضي', 'مقروئية', 'تصميم بمساعدة حاسوب', 'اتصال بصري',
      'علم العلامات', 'نسبة ذهبية', 'اختبار قابلية الاستخدام'],
    seeds: ['قانون فيتس', 'مبادئ الجشطالت', 'هندسة المعلومات', 'تصميم متجاوب', 'التصميم المتمركز حول المستخدم',
      'التسلسل الهرمي البصري', 'علم النفس المعرفي', 'حمل معرفي', 'طباعة الحروف', 'نموذج أولي'],
  },
  product: {
    icon: '📈', ar: 'منتج وستارت أب',
    titles: ['ريادة أعمال', 'شركة ناشئة', 'حاضنة أعمال', 'تسعير', 'تسويق', 'مزيج تسويقي', 'إدارة المنتج',
      'دورة حياة المنتج', 'ابتكار', 'إدارة إستراتيجية', 'اقتصاد جزئي', 'تمويل جماعي', 'اندماج واستحواذ',
      'سلسلة توريد', 'تجارة إلكترونية', 'علامة تجارية', 'سوق', 'ميزة تنافسية', 'تخطيط إستراتيجي',
      'خدمة العملاء', 'إدارة المشاريع', 'احتكار', 'طلب', 'ربح', 'استثمار', 'شركة'],
    seeds: ['ملاءمة المنتج للسوق', 'الحد الأدنى من المنتج القابل للتطبيق', 'عرض القيمة', 'مؤشرات الأداء الرئيسية',
      'رضا العملاء', 'ولاء العملاء', 'تحليل سوات', 'تسويق رقمي', 'تحسين محركات البحث', 'رأس المال المغامر'],
  },
  tech: {
    icon: '🤖', ar: 'تكنولوجيا وAI',
    titles: ['ذكاء اصطناعي', 'تعلم الآلة', 'تعلم عميق', 'خوارزمية', 'حوسبة سحابية', 'إنترنت الأشياء',
      'سلسلة الكتل', 'أمن المعلومات', 'حوسبة كمومية', 'روبوت', 'بيانات ضخمة', 'تشغيل ذاتي', 'قانون مور',
      'حاسوب', 'وحدة معالجة الرسوميات', 'نموذج لغوي كبير', 'تعرف المحارف البصري', 'مساعد افتراضي',
      'إنترنت', 'شبكة حاسوب', 'نظام تشغيل', 'قاعدة بيانات', 'معلوماتية (حقل أكاديمي)', 'ذكاء عام اصطناعي',
      'أخلاقيات الذكاء الاصطناعي', 'شبكة عصبونية اصطناعية', 'هندسة البرمجيات', 'تطوير برمجيات',
      'برمجة', 'مصدر مفتوح', 'برمجيات حرة', 'حوسبة موزعة', 'فيروس حاسوب', 'تصيد احتيالي'],
    seeds: ['معالجة اللغات الطبيعية', 'رؤية حاسوبية', 'نظام توصية', 'واجهة برمجة التطبيقات', 'تعلم معزز',
      'شبكة عصبية تلافيفية', 'شبكة عصبونية اصطناعية', 'تعلم بالإشراف', 'أمن سيبراني', 'حوسبة'],
  },
  science: {
    icon: '🔬', ar: 'علوم عامة',
    titles: ['إنتروبيا', 'النسبية العامة', 'ميكانيكا الكم', 'الانفجار العظيم', 'حمض نووي',
      'حمض نووي ريبوزي منقوص الأكسجين', 'التطور', 'خلية', 'دماغ', 'دماغ بشري', 'نوم', 'جهاز مناعي', 'لقاح',
      'طاقة شمسية', 'تغير المناخ', 'دورة الماء', 'زلزال', 'بركان', 'كويكب', 'جين', 'بكتيريا', 'فطر', 'ضوء',
      'صوت', 'جاذبية', 'كهرطيسية', 'ديناميكا حرارية', 'ضغط جوي', 'ماء', 'أكسجين', 'هيدروجين', 'نجم',
      'المجموعة الشمسية', 'المريخ', 'هرمون', 'إنزيم', 'أيض', 'طفرة (أحياء)', 'مغناطيسية',
      'الجدول الدوري'],
    seeds: ['ثقب أسود', 'مجرة', 'نظرية الكم', 'طاقة', 'فيروس', 'مناعة', 'هرمون', 'إنزيم', 'أيض',
      'خلية جذعية', 'علم الوراثة', 'طفرة', 'مغناطيسية', 'موجة'],
  },
};

const shuffle = a => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
};

async function summaryOf(title) {
  try {
    const d = await getJson(`${AR}/api/rest_v1/page/summary/${encodeURIComponent(String(title).replace(/ /g, '_'))}`, 5000);
    if (!d || d.type !== 'standard' || !d.extract) return null;
    const text = d.extract.replace(/\s+/g, ' ').trim();
    if (text.length < 260 || BAD.test(text.slice(0, 120))) return null;
    const url = d.content_urls?.desktop?.page;
    if (!url) return null;
    return { title: d.title, extract: text, url };
  } catch { return null; }
}

async function searchTitles(q) {
  try {
    const j = await getJson(`${AR}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&srnamespace=0&format=json&utf8=1`, 5000);
    return (j?.query?.search || []).map(x => x.title);
  } catch { return []; }
}

// بيختار معلومة جديدة لموضوع معيّن، مستبعد اللي اتبعت قبل كده
export async function pick(topicKey, seen = [], maxTries = 5) {
  const t = TOPICS[topicKey];
  if (!t) return null;
  const skip = new Set((seen || []).map(norm));
  const titles = shuffle(t.titles).filter(x => !skip.has(norm(x)));
  // لو العناوين المتحقق منها خلصت، ندوّر على عناوين جديدة بالبحث
  if (titles.length < 3) {
    for (const q of shuffle(t.seeds).slice(0, 3)) titles.push(...(await searchTitles(q)));
  }
  const tried = new Set();
  let tries = 0;
  for (const ti of titles) {
    const k = norm(ti);
    if (!k || skip.has(k) || tried.has(k)) continue;
    tried.add(k);
    if (++tries > maxTries) break;
    const item = await summaryOf(ti);
    if (item && !skip.has(norm(item.title))) return item;
  }
  return null;
}

export function message(item, topicKey) {
  const t = TOPICS[topicKey] || TOPICS.science;
  return `${t.icon} <b>${t.ar}</b>\n<b>${esc(item.title)}</b>\n${esc(clip(item.extract, 400))}\n<a href="${escAttr(item.url)}">المصدر: ويكيبيديا</a>`;
}

// آخر موعد فات اللي لسه ما اتبعتش النهاردة (مفيش تعويض للمواعيد القديمة)
export function dueSlot(nowP, state) {
  const done = state.know_day === nowP.day ? (state.know_slots || []) : [];
  const mins = nowP.hour * 60 + nowP.minute;
  let idx = -1;
  SLOTS.forEach((s, i) => { if (mins >= s.h * 60 + s.m) idx = i; });
  if (idx < 0 || done.includes(idx)) return null;
  return idx;
}
