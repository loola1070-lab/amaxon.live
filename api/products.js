const TAG = "thefindsbouti-21";
const CATEGORIES = [
  { slug: "beauty", name: "عطور وجمال", keyword: "عطر" },
  { slug: "kitchen", name: "منزل ومطبخ", keyword: "أدوات مطبخ" },
  { slug: "sporting-goods", name: "رياضة", keyword: "أدوات رياضية" },
  { slug: "electronics", name: "إلكترونيات", keyword: "سماعات" },
  { slug: "shoes", name: "أحذية", keyword: "حذاء رياضي" },
  { slug: "luggage", name: "شنط", keyword: "شنطة نسائية" },
  { slug: "health-personal-care", name: "عناية شخصية", keyword: "عناية بالبشرة" },
  { slug: "home-improvement", name: "المنزل", keyword: "منظمات منزلية" },
  { slug: "grocery", name: "ضيافة وأغذية", keyword: "قهوة" },
  { slug: "toys-and-games", name: "هدايا وتوزيعات", keyword: "هدية" },
];
const SOURCES = [
  { kind: "new-releases", label: "وصل حديثًا" },
  { kind: "movers-and-shakers", label: "الأسرع صعودًا" },
  { kind: "bestsellers", label: "الأكثر مبيعًا" },
];
const PER_CATEGORY = 10;
const PER_SOURCE_CAP = 50;
const FALLBACK = [
  { asin: "B0DQJBMZVW", title: "عطر Lattafa Asad Bourbon", category: "عطور وجمال", price: 98.67, rating: 4.4, image: "", source: "احتياطي" },
  { asin: "B08NV5PCRG", title: "زينة رمضان ذهبية هلال ونجوم وفوانيس", category: "منزل ومطبخ", price: 81.42, rating: 4.6, image: "", source: "احتياطي" },
  { asin: "B0BS4FM3FP", title: "حذاء Skechers سهل اللبس", category: "أحذية", price: 199, rating: 4.5, image: "", source: "احتياطي" },
  { asin: "B08CPR697X", title: "شنطة ALDO", category: "شنط", price: 291.31, rating: 4.5, image: "", source: "احتياطي" },
];
const AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchTimeout(url, opts={}, ms=7000){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms);try{return await fetch(url,{...opts,signal:c.signal});}finally{clearTimeout(t);}}
function decode(s){return (s||"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/\s+/g," ").trim();}
function rotationSeed(now=new Date()){const r=new Date(now.toLocaleString("en-US",{timeZone:"Asia/Riyadh"}));const day=Math.floor(Date.UTC(r.getFullYear(),r.getMonth(),r.getDate())/86400000);return day*2+(r.getHours()>=12?1:0);}
function rotateSlice(list,take,seed,salt=0){if(list.length<=take)return list.slice();const offset=((seed*7+salt*3)%(list.length-take+1)+list.length)%(list.length-take+1);return list.slice(offset,offset+take);}
function parseProducts(html,category,sourceLabel){
  const out=[],seen=new Set();
  for(const chunk of html.split(/data-asin="/).slice(1)){
    const asin=(chunk.match(/^([A-Z0-9]{10})"/)||[])[1];
    if(!asin||seen.has(asin))continue;
    const img=chunk.match(/<img[^>]+src="(https:\/\/(?:m\.media-amazon\.com|images-[a-z]+\.ssl-images-amazon\.com)\/images\/I\/[^"]+)"/);
    const alt=chunk.match(/<img[^>]+alt="([^"]{8,300})"/);
    const title=decode(alt?alt[1]:"");
    if(!title||/captcha|robot/i.test(title))continue;
    const priceM=chunk.match(/a-offscreen">\s*(?:SAR|ر\.س\.?)\s*([\d,]+(?:\.\d+)?)/i)||chunk.match(/(?:SAR|ر\.س\.?)\s*([\d,]+(?:\.\d+)?)/i);
    const ratingM=chunk.match(/([\d.]+)\s*(?:out of 5|من 5)/i);
    seen.add(asin);
    out.push({asin,title,category,source:sourceLabel,price:priceM?parseFloat(priceM[1].replace(/,/g,"")):null,rating:ratingM?parseFloat(ratingM[1]):null,image:img?img[1].replace(/\._[^.]+_\./,"._AC_SL500_."):""});
    if(out.length>=PER_SOURCE_CAP)break;
  }
  return out;
}
async function fetchList(cat,source,seed,attempt=0){
  const pg=((seed+attempt)%2)+1;
  const locale=attempt===0?"ar":"en";
  const url=`https://www.amazon.sa/-/${locale}/gp/${source.kind}/${cat.slug}/?pg=${pg}&_=${seed}`;
  const res=await fetchTimeout(url,{headers:{"User-Agent":AGENTS[attempt%AGENTS.length],"Accept-Language":locale==="ar"?"ar-SA,ar;q=0.9,en;q=0.8":"en-SA,en;q=0.9,ar;q=0.8",Accept:"text/html,application/xhtml+xml","Cache-Control":"no-cache"},redirect:"follow"});
  if(!res.ok)return [];
  const html=await res.text();
  if(/captcha|Enter the characters/i.test(html.slice(0,8000))){if(attempt<2){await sleep(1200);return fetchList(cat,source,seed,attempt+1);}return [];}
  return parseProducts(html,cat.name,source.label);
}
async function fetchSearch(cat,seed,attempt=0){
  const pg=(seed%2)+1;
  const url=`https://www.amazon.sa/s?k=${encodeURIComponent(cat.keyword)}&s=date-desc-rank&page=${pg}&_=${seed}`;
  const res=await fetchTimeout(url,{headers:{"User-Agent":AGENTS[(seed+attempt)%AGENTS.length],"Accept-Language":"ar-SA,ar;q=0.9,en;q=0.8",Accept:"text/html,application/xhtml+xml","Cache-Control":"no-cache"},redirect:"follow"});
  if(!res.ok)return [];
  const html=await res.text();
  if(/captcha|Enter the characters/i.test(html.slice(0,8000))){if(attempt<1){await sleep(1500);return fetchSearch(cat,seed,attempt+1);}return [];}
  const items=parseProducts(html,cat.name,"وصل حديثًا");
  if(!items.length&&attempt<1){await sleep(1500);return fetchSearch(cat,seed,attempt+1);}
  return items;
}
async function fetchCategory(cat,seed,salt){
  const picked=[],seen=new Set();
  for(const source of SOURCES){
    if(picked.length>=PER_CATEGORY)break;
    let list=[];
    try{list=await fetchList(cat,source,seed);}catch(_){list=[];}
    await sleep(350);
    for(const p of rotateSlice(list,PER_CATEGORY-picked.length,seed,salt)){
      if(seen.has(p.asin))continue;
      seen.add(p.asin);picked.push(p);
      if(picked.length>=PER_CATEGORY)break;
    }
  }
  if(picked.length<PER_CATEGORY){
    try{
      const list=await fetchSearch(cat,seed);
      await sleep(350);
      for(const p of rotateSlice(list,PER_CATEGORY-picked.length,seed,salt+11)){
        if(seen.has(p.asin))continue;
        seen.add(p.asin);picked.push(p);
        if(picked.length>=PER_CATEGORY)break;
      }
    }catch(_){}
  }
  return picked;
}
module.exports=async(req,res)=>{
  const seed=rotationSeed();
  const forceRefresh=/[?&]refresh=/.test(req.url||"");
  const categoryReport=new Array(CATEGORIES.length);
  const perCat=new Array(CATEGORIES.length);
  let next=0;
  async function worker(){while(next<CATEGORIES.length){const i=next++;const items=await fetchCategory(CATEGORIES[i],seed,i);perCat[i]=items;categoryReport[i]={category:CATEGORIES[i].name,count:items.length};}}
  await Promise.all([worker(),worker(),worker(),worker()]);
  let products=perCat.flat();
  const seen=new Set();
  products=products.filter(p=>seen.has(p.asin)?false:(seen.add(p.asin),true));
  const live=products.length>0;
  if(!live)products=FALLBACK;
  products=products.map((p,i)=>({...p,rank:i+1,url:`https://www.amazon.sa/dp/${p.asin}?tag=${TAG}`}));
  products=products.filter(p=>p.url.includes(`tag=${TAG}`));
  const bySource={};
  for(const p of products)bySource[p.source]=(bySource[p.source]||0)+1;
  res.setHeader("Cache-Control",forceRefresh?"no-store":"s-maxage=3600, stale-while-revalidate=1800");
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.status(200).json({updatedAt:new Date().toISOString(),version:"2027-01-02-v3",live,count:products.length,bySource,categories:categoryReport,products});
};
