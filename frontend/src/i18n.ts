export type Lang = "en" | "or";
const KEY = "dhandrishti-lang";
export function currentLang(): Lang {
  try {
    return localStorage.getItem(KEY) === "or" ? "or" : "en";
  } catch {
    return "en";
  }
}
export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* Session-only language */
  }
  document.documentElement.lang = lang;
}
export function odia() {
  return typeof document !== "undefined" && document.documentElement.lang === "or";
}
export const tr = (en: string, or: string) => (odia() ? or : en);
const districts: Record<string, string> = {
  angul: "ଅନୁଗୁଳ",
  balangir: "ବଲାଙ୍ଗିର",
  balasore: "ବାଲେଶ୍ୱର",
  bargarh: "ବରଗଡ଼",
  bhadrak: "ଭଦ୍ରକ",
  boudh: "ବୌଦ୍ଧ",
  cuttack: "କଟକ",
  deogarh: "ଦେବଗଡ଼",
  dhenkanal: "ଢେଙ୍କାନାଳ",
  gajapati: "ଗଜପତି",
  ganjam: "ଗଞ୍ଜାମ",
  jagatsinghpur: "ଜଗତସିଂହପୁର",
  jajpur: "ଯାଜପୁର",
  jharsuguda: "ଝାରସୁଗୁଡ଼ା",
  kalahandi: "କଳାହାଣ୍ଡି",
  kandhamal: "କନ୍ଧମାଳ",
  kendrapara: "କେନ୍ଦ୍ରାପଡ଼ା",
  keonjhar: "କେନ୍ଦୁଝର",
  khordha: "ଖୋର୍ଦ୍ଧା",
  koraput: "କୋରାପୁଟ",
  malkangiri: "ମାଲକାନଗିରି",
  mayurbhanj: "ମୟୂରଭଞ୍ଜ",
  nabarangpur: "ନବରଙ୍ଗପୁର",
  nayagarh: "ନୟାଗଡ଼",
  nuapada: "ନୂଆପଡ଼ା",
  puri: "ପୁରୀ",
  rayagada: "ରାୟଗଡ଼ା",
  sambalpur: "ସମ୍ବଲପୁର",
  subarnapur: "ସୁବର୍ଣ୍ଣପୁର",
  sundargarh: "ସୁନ୍ଦରଗଡ଼",
};
export const districtName = (d: { name: string; slug: string }) => tr(d.name, districts[d.slug] ?? d.name);
export const matches = (d: { name: string; slug: string; aliases: string[] }, query: string) =>
  [d.name, d.slug, districts[d.slug], ...d.aliases].some((s) =>
    s?.normalize().toLowerCase().includes(query.normalize().trim().toLowerCase()),
  );
const months: Record<string, string> = {
  Jan: "ଜାନୁଆରୀ",
  Feb: "ଫେବୃଆରୀ",
  Mar: "ମାର୍ଚ୍ଚ",
  Apr: "ଏପ୍ରିଲ",
  May: "ମେ",
  Dec: "ଡିସେମ୍ବର",
  Jun: "ଜୁନ",
  Jul: "ଜୁଲାଇ",
  Aug: "ଅଗଷ୍ଟ",
  Sep: "ସେପ୍ଟେମ୍ବର",
  Oct: "ଅକ୍ଟୋବର",
  Nov: "ନଭେମ୍ବର",
};
export const month = (name: string) => tr(name, months[name] ?? name);
const drivers: Record<string, string> = {
  hot_days: "ଗରମ ଦିନ",
  coastal: "ଉପକୂଳ",
  kbk: "କେବିକେ",
  prcp_anom_season: "ଋତୁକାଳୀନ ବର୍ଷା",
  prcp_anom_recent: "ଗତ ଦୁଇ ମାସର ବର୍ଷା",
  gwet_anom_mean: "ମାଟିର ଆର୍ଦ୍ରତା",
  tmax_anom_mean: "ଦିନର ତାପମାତ୍ରା",
  dry_spell_days: "ବର୍ଷାହୀନ ଦିନ",
  heavy_days_season: "ପ୍ରବଳ ବର୍ଷା ଦିନ",
  prcp_3day_max: "ତିନି ଦିନର ସର୍ବାଧିକ ବର୍ଷା",
  cyclone_wind_kt: "ବାତ୍ୟାର ପବନ ବେଗ",
  cyclone_exposure: "ବାତ୍ୟାର ପ୍ରଭାବ",
};
export const driverLabel = (feature: string, label: string) => tr(label, drivers[feature] ?? label);
const crops: Record<string, string> = {
  "Arhar/Tur": "ହରଡ଼",
  "Castor Seed": "ଜଡ଼ା",
  Coriander: "ଧନିଆ",
  "Cotton(Lint)": "କପା",
  "Dry Chillies": "ଶୁଖିଲା ଲଙ୍କା",
  Garlic: "ରସୁଣ",
  Ginger: "ଅଦା",
  Gram: "ଚଣା",
  Groundnut: "ଚିନାବାଦାମ",
  "Horse-Gram": "କୋଳଥ",
  Maize: "ମକା",
  Mesta: "ମେସ୍ତା",
  "Moong(Green Gram)": "ମୁଗ",
  "Niger Seed": "ରାଶି (ନାଇଜର)",
  Onion: "ପିଆଜ",
  "Other Kharif Pulses": "ଅନ୍ୟ ଖରିଫ ଡାଲି",
  "Other Rabi Pulses": "ଅନ୍ୟ ରବି ଡାଲି",
  "Peas & Beans (Pulses)": "ମଟର ଓ ଶିମ୍ବ",
  Potato: "ଆଳୁ",
  Ragi: "ମାଣ୍ଡିଆ",
  "Rapeseed &Mustard": "ସୋରିଷ",
  Rice: "ଚାଉଳ",
  Safflower: "କୁସୁମ",
  Sannhamp: "ଛଣପଟ",
  Sesamum: "ରାଶି",
  "Small Millets": "କ୍ଷୁଦ୍ର ଶସ୍ୟ",
  Sugarcane: "ଆଖୁ",
  Sunflower: "ସୂର୍ଯ୍ୟମୁଖୀ",
  "Sweet Potato": "କନ୍ଦମୂଳ",
  Tobacco: "ଧୂଆଁପତ୍ର",
  Turmeric: "ହଳଦୀ",
  Urad: "ବିରି",
  Wheat: "ଗହମ",
  "Cowpea(Lobia)": "ଝୁଡ଼ଙ୍ଗ",
  Jowar: "ଜୁଆର",
  Jute: "ଝୋଟ",
  Linseed: "ଅଳସୀ",
  Masoor: "ମସୁର",
  Bajra: "ବାଜରା",
  Soyabean: "ସୋୟାବିନ୍",
  Autumn: "ଶରତ",
  Kharif: "ଖରିଫ",
  Summer: "ଗ୍ରୀଷ୍ମ",
  Total: "ମୋଟ",
  Winter: "ଶୀତ",
  Rabi: "ରବି",
  "Whole Year": "ବର୍ଷସାରା",
  "Paddy(Dhan)(Common)": "ଧାନ",
  "Green Gram (Moong)(Whole)": "ମୁଗ",
  "Black Gram (Urd Beans)(Whole)": "ବିରି",
  Mustard: "ସୋରିଷ",
  Tomato: "ଟମାଟୋ",
  Brinjal: "ବାଇଗଣ",
};
export const cropLabel = (name: string) => tr(name, crops[name] ?? name);
