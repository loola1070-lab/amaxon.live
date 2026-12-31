// لقطات اليوم — يجلب الأكثر مبيعًا من أمازون السعودية ويضيف تاق العمولة.
// يعمل كدالة Serverless على Vercel، ويُخزَّن مؤقتًا 12 ساعة (تحديث مرتين يوميًا تقريبًا).
const TAG = "thefindsbouti-21";

const CATEGORIES = [
  { slug: "beauty", name: "عطور وجمال" },
  { slug: "kitchen", name: "منزل ومطبخ" },
  { slug: "sporting-goods", name: "رياضة" },
  { slug: "electronics", name: "إلكترونيات" },
  { slug: "shoes", name: "أحذية" },
  { slug: "luggage", name: "شنط" },
  { slug: "health-personal-care", name: "عناية شخصية" },
  { slug: "home-improvement", name: "المنزل" },
];

// نسخة احتياطية (رُصدت 2026-12-30) تظهر فقط إذا تعذّر الجلب من أمازون.
const FALLBACK = [
  { asin: "B0DQJBMZVW", title: "عطر Lattafa Asad Bourbon", category: "عطور وجمال", price: 98.67, rating: 4.4, image: "" },
  { asin: "B08NV5PCRG", title: "زينة رمضان ذهبية هلال ونجوم وفوانيس", category: "منزل ومطبخ", price: 81.42, rating: 4.6, image: "" },
  { asin: "B0BS4FM3FP", title: "حذاء Skechers سهل اللبس", category: "أحذية", price: 199, rating: 4.5, image: "" },
  { asin: "B08CPR697X", title: "شنطة ALDO", category: "شنط", price: 291.31, rating: 4.5, image: "" },
  { asin: "B0CBWJDN1X", title: "دمبل قابل للتعديل", category: "رياضة", price: 399.99, rating: 4.3, image: "" },
  { asin: "B07QFVVDJW", title: "صينية ضيافة مقسمة بغطاء", category: "منزل ومطبخ", price: 120.65, rating: 4.2, image: "" },
  { asin: "B0D7SH7GT9", title: "سخانات بوفيه ذهبية 4 قطع", category: "منزل ومطبخ", price: 1010.48, rating: 4.5, image: "" },
];

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "ar-SA,ar;q=0.9,en;q=0.8",
  Accept: "text/html,application/xhtml+xml",
};

function decode(s) {
  return (s || "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}

function parseProducts(html, category) {
  const out = [];
  const chunks = html.split(/data-asin="/).slice(1);
  for (const chunk of chunks) {
    const asin = (chunk.match(/^([A-Z0-9]{10})"/) || [])[1];
    if (!asin) continue;
    const img = chunk.match(/(?:data-src|src)="(https:\/\/(?:m\.media-amazon\.com|images-[a-z]+\.ssl-images-amazon\.com)\/images\/I\/[^"]+)"/);
    const alt = chunk.match(/<img[^>]+alt="([^"]{8,300})"/);
    const title = decode(alt ? alt[1] : "");
    if (!title || /captcha|robot/i.test(title)) continue;
    const priceM =
      chunk.match(/a-offscreen">\s*(?:SAR|ر\.س\.?)\s*([\d,]+(?:\.\d+)?)/i) ||
      chunk.match(/(?:SAR|ر\.س\.?)\s*([\d,]+(?:\.\d+)?)/i);
    const ratingM = chunk.match(/([\d.]+)\s*(?:out of 5|من 5)/i);
    out.push({
      asin,
      title,
      category,
      price: priceM ? parseFloat(priceM[1].replace(/,/g, "")) : null,
      rating: ratingM ? parseFloat(ratingM[1]) : null,
      image: img ? img[1].replace(/\._[^.]+_\./, "._AC_SL500_.") : "",
    });
    if (out.length >= 8) break;
  }
  return out;
}

async function fetchCategory(cat) {
  const url = `https://www.amazon.sa/-/ar/gp/bestsellers/${cat.slug}/`;
  const res = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!res.ok) return [];
  const html = await res.text();
  if (/captcha|Enter the characters/i.test(html.slice(0, 5000))) return [];
  return parseProducts(html, cat.name);
}

module.exports = async (req, res) => {
  let products = [];
  try {
    const results = await Promise.allSettled(CATEGORIES.map(fetchCategory));
    const seen = new Set();
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      for (const p of r.value) {
        if (seen.has(p.asin)) continue;
        seen.add(p.asin);
        products.push(p);
      }
    }
  } catch (_) { /* نكمل بالنسخة الاحتياطية */ }

  const live = products.length >= 8;
  if (!live) products = FALLBACK;

  products = products.map((p, i) => ({
    ...p,
    rank: i + 1,
    url: `https://www.amazon.sa/dp/${p.asin}?tag=${TAG}`,
  }));

  // كاش على حافة Vercel: 12 ساعة + تحديث بالخلفية، فيتحدث الموقع وحده مرتين يوميًا.
  res.setHeader("Cache-Control", "s-maxage=43200, stale-while-revalidate=86400");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({
    updatedAt: new Date().toISOString(),
    live,
    count: products.length,
    products,
  });
};
```[cite: 5]

### طريقة الاستبدال:
1. افتحي ملف **`api/products.js`** على GitHub واضغطي أيقونة **القلم** (Edit).
2. حدّدي الكود القديم بالكامل (`Cmd + A`) واحذفيه، ثم الصقي الكود الجديد (`Cmd + V`).
3. اضغطي **Commit changes** مرتين.
4. انتظري بضع ثوانٍ حتى ينتهي Vercel من التحديث التلقائي، ثم افتحي الموقع وحدّثيه بالضغط على **Cmd + Shift + R**.
