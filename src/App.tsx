import { type ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "./types";

type UiCopy = {
  siteLabel: string;
  languageLabel: string;
  heroEyebrow: string;
  heroTitle: string;
  heroBody: string;
  featureSourceTitle: string;
  featureSourceBody: string;
  uploadSlidesLabel: string;
  slidesLinkLabel: string;
  slidesLinkPlaceholder: string;
  addLinkLabel: string;
  sourceReadyLabel: string;
  clearSourceLabel: string;
  unsupportedFileMessage: string;
  slidesLinkErrorMessage: string;
  translateDeckLabel: string;
  thinking: string;
  agent: string;
  you: string;
  sendLabel: string;
  placeholder: string;
  disclaimer: string;
  sending: string;
  send: string;
  initialAssistantMessage: string;
  errorFallback: string;
};

type FileSource = {
  kind: "file";
  name: string;
  mimeType: string;
  encoding: "text" | "base64";
  content: string;
};

type DeckArtifact = {
  fileName: string;
  mimeType: string;
  contentBase64: string;
};

const sourceCopy: UiCopy = {
  siteLabel: "Product Training Bot",
  languageLabel: "Select language",
  heroEyebrow: "Product Training Bot",
  heroTitle: "Learn how the feature works.",
  heroBody:
    "Upload a PPTX deck, and I’ll return the deck translated for the language you selected.",
  featureSourceTitle: "Feature summary source",
  featureSourceBody:
    "Upload a PPTX presentation before translating.",
  uploadSlidesLabel: "Upload PPTX",
  slidesLinkLabel: "Google Slides link",
  slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
  addLinkLabel: "Add link",
  sourceReadyLabel: "Source attached",
  clearSourceLabel: "Clear source",
  unsupportedFileMessage:
    "Please upload a .pptx presentation.",
  slidesLinkErrorMessage:
    "Please paste a Google Slides link from docs.google.com/presentation.",
  translateDeckLabel: "Translate PPTX",
  thinking: "Thinking",
  agent: "Agent",
  you: "You",
  sendLabel: "Send a message",
  placeholder:
    "Ask the agent to explain a feature or upload a feature summary.",
  disclaimer: "Content is AI-generated.",
  sending: "Sending...",
  send: "Send",
  initialAssistantMessage:
    "I'm your product training agent. Ask about onboarding, product FAQs, launch messaging, or customer support scenarios.",
  errorFallback: "Something went wrong while contacting the agent.",
};

const localTranslations: Record<LanguageCode, UiCopy> = {
  uk: sourceCopy,
  zhHans: {
    siteLabel: "产品培训机器人",
    languageLabel: "选择语言",
    heroEyebrow: "产品培训机器人",
    heroTitle: "了解功能如何运作。",
    heroBody: "上传功能简介文件或粘贴 Google Slides 链接后，我会把整套幻灯片翻译成你选定的语言。",
    featureSourceTitle: "功能简介来源",
    featureSourceBody: "上传文字型幻灯片导出文件，或添加 Google Slides 链接后再翻译。",
    uploadSlidesLabel: "上传文件",
    slidesLinkLabel: "Google Slides 链接",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "添加链接",
    sourceReadyLabel: "已附加来源",
    clearSourceLabel: "清除来源",
    unsupportedFileMessage: "请上传文字型导出文件，例如 .txt、.md、.csv、.json 或 .html。",
    slidesLinkErrorMessage: "请粘贴来自 docs.google.com/presentation 的 Google Slides 链接。",
    translateDeckLabel: "翻译幻灯片",
    thinking: "思考中",
    agent: "智能体",
    you: "你",
    sendLabel: "发送消息",
    placeholder: "让智能体解释一个功能、模拟销售对话，或起草培训内容。",
    disclaimer: "内容由 AI 生成。",
    sending: "发送中...",
    send: "发送",
    initialAssistantMessage:
      "我是你的产品培训智能体。你可以询问入门、产品常见问题、发布文案或客户支持场景。",
    errorFallback: "联系智能体时出错。",
  },
  zhHant: {
    siteLabel: "產品培訓機器人",
    languageLabel: "選擇語言",
    heroEyebrow: "產品培訓機器人",
    heroTitle: "了解功能如何運作。",
    heroBody: "上傳功能簡介檔案或貼上 Google Slides 連結後，我會把整套投影片翻譯成你選定的語言。",
    featureSourceTitle: "功能簡介來源",
    featureSourceBody: "上傳文字型投影片匯出檔，或新增 Google Slides 連結後再翻譯。",
    uploadSlidesLabel: "上傳檔案",
    slidesLinkLabel: "Google Slides 連結",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "新增連結",
    sourceReadyLabel: "已附加來源",
    clearSourceLabel: "清除來源",
    unsupportedFileMessage: "請上傳文字型匯出檔，例如 .txt、.md、.csv、.json 或 .html。",
    slidesLinkErrorMessage: "請貼上來自 docs.google.com/presentation 的 Google Slides 連結。",
    translateDeckLabel: "翻譯投影片",
    thinking: "思考中",
    agent: "智能體",
    you: "你",
    sendLabel: "傳送訊息",
    placeholder: "讓智能體解釋一個功能、模擬銷售對話，或起草培訓內容。",
    disclaimer: "內容由 AI 產生。",
    sending: "傳送中...",
    send: "傳送",
    initialAssistantMessage:
      "我是你的產品培訓智能體。你可以詢問入門、產品常見問題、發布文案或客戶支援情境。",
    errorFallback: "聯絡智能體時發生錯誤。",
  },
  ms: {
    siteLabel: "Bot Latihan Produk",
    languageLabel: "Pilih bahasa",
    heroEyebrow: "Bot Latihan Produk",
    heroTitle: "Fahami cara ciri ini berfungsi.",
    heroBody:
      "Muat naik fail ringkasan ciri atau tampal pautan Google Slides, dan saya akan memulangkan slaid yang diterjemahkan ke bahasa yang anda pilih.",
    featureSourceTitle: "Sumber ringkasan ciri",
    featureSourceBody:
      "Muat naik eksport slaid berasaskan teks atau tambahkan pautan Google Slides sebelum menterjemah.",
    uploadSlidesLabel: "Muat naik fail",
    slidesLinkLabel: "Pautan Google Slides",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "Tambah pautan",
    sourceReadyLabel: "Sumber dilampirkan",
    clearSourceLabel: "Kosongkan sumber",
    unsupportedFileMessage:
      "Sila muat naik eksport berasaskan teks seperti .txt, .md, .csv, .json, atau .html.",
    slidesLinkErrorMessage:
      "Sila tampal pautan Google Slides daripada docs.google.com/presentation.",
    translateDeckLabel: "Terjemah slaid",
    thinking: "Sedang berfikir",
    agent: "Ejen",
    you: "Anda",
    sendLabel: "Hantar mesej",
    placeholder:
      "Minta ejen menerangkan ciri, mensimulasikan panggilan jualan, atau drafkan kandungan latihan.",
    disclaimer: "Kandungan dijana oleh AI.",
    sending: "Menghantar...",
    send: "Hantar",
    initialAssistantMessage:
      "Saya ejen latihan produk anda. Tanya tentang onboarding, FAQ produk, mesej pelancaran, atau senario sokongan pelanggan.",
    errorFallback: "Sesuatu berlaku semasa menghubungi ejen.",
  },
  id: {
    siteLabel: "Bot Pelatihan Produk",
    languageLabel: "Pilih bahasa",
    heroEyebrow: "Bot Pelatihan Produk",
    heroTitle: "Pelajari cara fitur bekerja.",
    heroBody:
      "Unggah file ringkasan fitur atau tempel tautan Google Slides, lalu saya akan mengembalikan slide yang diterjemahkan ke bahasa yang Anda pilih.",
    featureSourceTitle: "Sumber ringkasan fitur",
    featureSourceBody:
      "Unggah ekspor slide berbasis teks atau tambahkan tautan Google Slides sebelum menerjemahkan.",
    uploadSlidesLabel: "Unggah file",
    slidesLinkLabel: "Tautan Google Slides",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "Tambahkan tautan",
    sourceReadyLabel: "Sumber dilampirkan",
    clearSourceLabel: "Hapus sumber",
    unsupportedFileMessage:
      "Silakan unggah ekspor berbasis teks seperti .txt, .md, .csv, .json, atau .html.",
    slidesLinkErrorMessage:
      "Silakan tempel tautan Google Slides dari docs.google.com/presentation.",
    translateDeckLabel: "Terjemahkan slide",
    thinking: "Sedang berpikir",
    agent: "Agen",
    you: "Anda",
    sendLabel: "Kirim pesan",
    placeholder:
      "Minta agen menjelaskan fitur, mensimulasikan panggilan penjualan, atau menyusun materi pelatihan.",
    disclaimer: "Konten dibuat oleh AI.",
    sending: "Mengirim...",
    send: "Kirim",
    initialAssistantMessage:
      "Saya agen pelatihan produk Anda. Tanyakan tentang onboarding, FAQ produk, pesan peluncuran, atau skenario dukungan pelanggan.",
    errorFallback: "Terjadi kesalahan saat menghubungi agen.",
  },
  th: {
    siteLabel: "บอทฝึกอบรมสินค้า",
    languageLabel: "เลือกภาษา",
    heroEyebrow: "บอทฝึกอบรมสินค้า",
    heroTitle: "เรียนรู้ว่าฟีเจอร์ทำงานอย่างไร",
    heroBody:
      "อัปโหลดไฟล์สรุปฟีเจอร์หรือวางลิงก์ Google Slides แล้วฉันจะส่งสไลด์ที่แปลเป็นภาษาที่คุณเลือก",
    featureSourceTitle: "แหล่งที่มาของสรุปฟีเจอร์",
    featureSourceBody:
      "อัปโหลดไฟล์สไลด์แบบข้อความ หรือเพิ่มลิงก์ Google Slides ก่อนแปล",
    uploadSlidesLabel: "อัปโหลดไฟล์",
    slidesLinkLabel: "ลิงก์ Google Slides",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "เพิ่มลิงก์",
    sourceReadyLabel: "เพิ่มแหล่งที่มาแล้ว",
    clearSourceLabel: "ล้างแหล่งที่มา",
    unsupportedFileMessage:
      "โปรดอัปโหลดไฟล์ที่เป็นข้อความ เช่น .txt, .md, .csv, .json หรือ .html",
    slidesLinkErrorMessage:
      "โปรดวางลิงก์ Google Slides จาก docs.google.com/presentation",
    translateDeckLabel: "แปลสไลด์",
    thinking: "กำลังคิด",
    agent: "เอเจนต์",
    you: "คุณ",
    sendLabel: "ส่งข้อความ",
    placeholder:
      "ให้เอเจนต์อธิบายฟีเจอร์ จำลองการคุยกับฝ่ายขาย หรือร่างเนื้อหาฝึกอบรม",
    disclaimer: "เนื้อหานี้สร้างโดย AI",
    sending: "กำลังส่ง...",
    send: "ส่ง",
    initialAssistantMessage:
      "ฉันคือเอเจนต์ฝึกอบรมสินค้า ถามได้ทั้งเรื่อง onboarding, คำถามพบบ่อย, ข้อความเปิดตัว หรือสถานการณ์ซัพพอร์ตลูกค้า",
    errorFallback: "เกิดข้อผิดพลาดขณะติดต่อเอเจนต์",
  },
  fil: {
    siteLabel: "Bot sa Pagsasanay ng Produkto",
    languageLabel: "Pumili ng wika",
    heroEyebrow: "Bot sa Pagsasanay ng Produkto",
    heroTitle: "Alamin kung paano gumagana ang feature.",
    heroBody:
      "Mag-upload ng file ng feature summary o maglagay ng Google Slides link, at ibabalik ko ang deck na isinalin sa wikang pinili mo.",
    featureSourceTitle: "Pinagmulan ng feature summary",
    featureSourceBody:
      "Mag-upload ng text-based na slide export o magdagdag ng Google Slides link bago magsalin.",
    uploadSlidesLabel: "Mag-upload ng file",
    slidesLinkLabel: "Google Slides link",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "Idagdag ang link",
    sourceReadyLabel: "Nakalakip ang source",
    clearSourceLabel: "I-clear ang source",
    unsupportedFileMessage:
      "Mag-upload ng text-based export gaya ng .txt, .md, .csv, .json, o .html.",
    slidesLinkErrorMessage:
      "I-paste ang Google Slides link mula sa docs.google.com/presentation.",
    translateDeckLabel: "Isalin ang slides",
    thinking: "Nag-iisip",
    agent: "Agent",
    you: "Ikaw",
    sendLabel: "Magpadala ng mensahe",
    placeholder:
      "Sabihin sa agent na ipaliwanag ang isang feature, mag-simulate ng sales call, o bumuo ng training content.",
    disclaimer: "Ang nilalaman ay binuo ng AI.",
    sending: "Ipinapadala...",
    send: "Ipadala",
    initialAssistantMessage:
      "Ako ang iyong product training agent. Maaari mong itanong ang tungkol sa onboarding, product FAQs, launch messaging, o customer support scenarios.",
    errorFallback: "May naganap na problema habang kumokonekta sa agent.",
  },
  ta: {
    siteLabel: "தயாரிப்பு பயிற்சி போட்",
    languageLabel: "மொழியைத் தேர்ந்தெடுக்கவும்",
    heroEyebrow: "தயாரிப்பு பயிற்சி போட்",
    heroTitle: "அம்சம் எப்படி செயல்படுகிறது என்பதை அறிக.",
    heroBody:
      "அம்ச சுருக்கக் கோப்பை பதிவேற்றுங்கள் அல்லது Google Slides இணைப்பை ஒட்டுங்கள், பின்னர் நீங்கள் தேர்ந்தெடுத்த மொழியில் நான் ஸ்லைடுகளைத் திருப்பித் தருவேன்.",
    featureSourceTitle: "அம்ச சுருக்க மூலாதாரம்",
    featureSourceBody:
      "உரை-அடிப்படையிலான slide export-ஐ பதிவேற்றுங்கள் அல்லது மொழிபெயர்ப்பதற்கு முன் Google Slides இணைப்பைச் சேர்க்குங்கள்.",
    uploadSlidesLabel: "கோப்பை பதிவேற்று",
    slidesLinkLabel: "Google Slides இணைப்பு",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "இணைப்பைச் சேர்",
    sourceReadyLabel: "மூலம் இணைக்கப்பட்டது",
    clearSourceLabel: "மூலத்தை அழி",
    unsupportedFileMessage:
      ".txt, .md, .csv, .json, அல்லது .html போன்ற உரை-அடிப்படையிலான export-ஐ பதிவேற்றவும்.",
    slidesLinkErrorMessage:
      "docs.google.com/presentation இலிருந்து Google Slides இணைப்பை ஒட்டவும்.",
    translateDeckLabel: "ஸ்லைடுகளை மொழிபெயர்",
    thinking: "சிந்திக்கிறது",
    agent: "முகவர்",
    you: "நீங்கள்",
    sendLabel: "செய்தியை அனுப்பு",
    placeholder:
      "ஒரு அம்சத்தை விளக்க, விற்பனை அழைப்பை ஒத்திகை செய்ய, அல்லது பயிற்சி உள்ளடக்கம் உருவாக்க முகவரிடம் கேளுங்கள்.",
    disclaimer: "உள்ளடக்கம் AI மூலம் உருவாக்கப்பட்டது.",
    sending: "அனுப்புகிறது...",
    send: "அனுப்பு",
    initialAssistantMessage:
      "நான் உங்கள் product training agent. onboarding, product FAQs, launch messaging, அல்லது customer support scenarios பற்றி கேளுங்கள்.",
    errorFallback: "முகவருடன் தொடர்பு கொள்ளும்போது ஏதோ தவறு ஏற்பட்டது.",
  },
  vi: {
    siteLabel: "Bot đào tạo sản phẩm",
    languageLabel: "Chọn ngôn ngữ",
    heroEyebrow: "Bot đào tạo sản phẩm",
    heroTitle: "Tìm hiểu tính năng hoạt động như thế nào.",
    heroBody:
      "Tải lên tệp tóm tắt tính năng hoặc dán liên kết Google Slides, và tôi sẽ trả về bộ slide đã được dịch sang ngôn ngữ bạn chọn.",
    featureSourceTitle: "Nguồn tóm tắt tính năng",
    featureSourceBody:
      "Tải lên bản xuất slide dạng văn bản hoặc thêm liên kết Google Slides trước khi dịch.",
    uploadSlidesLabel: "Tải tệp lên",
    slidesLinkLabel: "Liên kết Google Slides",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "Thêm liên kết",
    sourceReadyLabel: "Đã đính kèm nguồn",
    clearSourceLabel: "Xóa nguồn",
    unsupportedFileMessage:
      "Vui lòng tải lên bản xuất dạng văn bản như .txt, .md, .csv, .json, hoặc .html.",
    slidesLinkErrorMessage:
      "Vui lòng dán liên kết Google Slides từ docs.google.com/presentation.",
    translateDeckLabel: "Dịch slide",
    thinking: "Đang suy nghĩ",
    agent: "Tác nhân",
    you: "Bạn",
    sendLabel: "Gửi tin nhắn",
    placeholder:
      "Hãy yêu cầu tác nhân giải thích một tính năng, mô phỏng cuộc gọi bán hàng, hoặc soạn nội dung đào tạo.",
    disclaimer: "Nội dung do AI tạo.",
    sending: "Đang gửi...",
    send: "Gửi",
    initialAssistantMessage:
      "Tôi là tác nhân đào tạo sản phẩm của bạn. Hãy hỏi về onboarding, câu hỏi thường gặp về sản phẩm, thông điệp ra mắt, hoặc các tình huống hỗ trợ khách hàng.",
    errorFallback: "Đã xảy ra lỗi khi liên hệ với tác nhân.",
  },
  ptBr: {
    siteLabel: "Bot de Treinamento de Produto",
    languageLabel: "Selecione o idioma",
    heroEyebrow: "Bot de Treinamento de Produto",
    heroTitle: "Entenda como o recurso funciona.",
    heroBody:
      "Envie um arquivo de resumo do recurso ou cole um link do Google Slides, e eu retornarei os slides traduzidos para o idioma que você escolheu.",
    featureSourceTitle: "Fonte do resumo do recurso",
    featureSourceBody:
      "Envie um export de slides em texto ou adicione um link do Google Slides antes de traduzir.",
    uploadSlidesLabel: "Enviar arquivo",
    slidesLinkLabel: "Link do Google Slides",
    slidesLinkPlaceholder: "https://docs.google.com/presentation/d/...",
    addLinkLabel: "Adicionar link",
    sourceReadyLabel: "Fonte anexada",
    clearSourceLabel: "Limpar fonte",
    unsupportedFileMessage:
      "Envie um export baseado em texto, como .txt, .md, .csv, .json ou .html.",
    slidesLinkErrorMessage:
      "Cole um link do Google Slides de docs.google.com/presentation.",
    translateDeckLabel: "Traduzir slides",
    thinking: "Pensando",
    agent: "Agente",
    you: "Você",
    sendLabel: "Enviar mensagem",
    placeholder:
      "Peça ao agente para explicar um recurso, simular uma conversa de vendas ou criar conteúdo de treinamento.",
    disclaimer: "O conteúdo é gerado por IA.",
    sending: "Enviando...",
    send: "Enviar",
    initialAssistantMessage:
      "Sou seu agente de treinamento de produto. Pergunte sobre onboarding, perguntas frequentes, mensagens de lançamento ou cenários de suporte ao cliente.",
    errorFallback: "Algo deu errado ao contatar o agente.",
  },
};

const languageOptions = [
  {
    code: "uk",
    label: "English",
    htmlLang: "en-GB",
    responseLanguage: "English",
  },
  {
    code: "zhHans",
    label: "简体中文",
    htmlLang: "zh-CN",
    responseLanguage: "Simplified Chinese",
  },
  {
    code: "zhHant",
    label: "繁體中文",
    htmlLang: "zh-Hant",
    responseLanguage: "Traditional Chinese",
  },
  {
    code: "ms",
    label: "Bahasa Melayu",
    htmlLang: "ms",
    responseLanguage: "Bahasa Melayu",
  },
  {
    code: "id",
    label: "Bahasa Indonesia",
    htmlLang: "id",
    responseLanguage: "Bahasa Indonesia",
  },
  {
    code: "th",
    label: "ไทย",
    htmlLang: "th",
    responseLanguage: "Thai",
  },
  {
    code: "fil",
    label: "Filipino",
    htmlLang: "fil",
    responseLanguage: "Tagalog",
  },
  {
    code: "ta",
    label: "தமிழ்",
    htmlLang: "ta",
    responseLanguage: "Tamil",
  },
  {
    code: "vi",
    label: "Tiếng Việt",
    htmlLang: "vi",
    responseLanguage: "Vietnamese",
  },
  {
    code: "ptBr",
    label: "Português",
    htmlLang: "pt-BR",
    responseLanguage: "Brazilian Portuguese",
  },
] as const;

type LanguageOption = (typeof languageOptions)[number];
type LanguageCode = LanguageOption["code"];

const languageMap = Object.fromEntries(
  languageOptions.map((option) => [option.code, option]),
) as Record<LanguageCode, LanguageOption>;

const translationCache = new Map<LanguageCode, UiCopy>([["uk", sourceCopy]]);
const textFileExtensions = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "html",
  "htm",
  "rtf",
  "xml",
  "yml",
  "yaml",
  "adoc",
  "asciidoc",
]);

function getInitialLanguage(): LanguageCode {
  if (typeof navigator === "undefined") {
    return "uk";
  }

  const browserLocale = navigator.language.toLowerCase();

  if (browserLocale.includes("zh-tw") || browserLocale.includes("hant")) {
    return "zhHant";
  }

  if (browserLocale.includes("zh")) {
    return "zhHans";
  }

  if (browserLocale.includes("ms")) {
    return "ms";
  }

  if (browserLocale.includes("id")) {
    return "id";
  }

  if (browserLocale.includes("fil") || browserLocale.includes("tl")) {
    return "fil";
  }

  if (browserLocale.includes("ta")) {
    return "ta";
  }

  if (browserLocale.includes("pt-br")) {
    return "ptBr";
  }

  if (browserLocale.includes("vi")) {
    return "vi";
  }

  if (browserLocale.includes("th")) {
    return "th";
  }

  return "uk";
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);
  const [uiCopy, setUiCopy] = useState<UiCopy>(
    translationCache.get(getInitialLanguage()) ?? sourceCopy,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [slideSource, setSlideSource] = useState<FileSource | null>(null);
  const [isPreparingSource, setIsPreparingSource] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isTranslatingUi, setIsTranslatingUi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const hasReplacedInitialMessage = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedLanguage = languageMap[language];
  const translationTarget = selectedLanguage.responseLanguage;

  useEffect(() => {
    document.documentElement.lang = selectedLanguage.htmlLang;
    document.title = uiCopy.siteLabel;
  }, [selectedLanguage.htmlLang, uiCopy.siteLabel]);

  useEffect(() => {
    let isCancelled = false;

    async function loadUiCopy() {
      const cachedCopy = translationCache.get(language);
      const fallbackCopy = sourceCopy;
      const nextCopy = cachedCopy ?? fallbackCopy;

      setUiCopy(nextCopy);
      translationCache.set(language, nextCopy);
      setIsTranslatingUi(true);

      try {
        const response = await fetch("/api/translate-ui", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            language: translationTarget,
            source: sourceCopy,
          }),
        });

        const payload = (await response.json()) as
          | { translation: UiCopy }
          | { error: string };

        if (!response.ok || !("translation" in payload)) {
          return;
        }

        translationCache.set(language, payload.translation);

        if (!isCancelled) {
          setUiCopy(payload.translation);
        }
      } catch (translationError) {
        if (!isCancelled) {
          setUiCopy(nextCopy);
        }
      } finally {
        if (!isCancelled) {
          setIsTranslatingUi(false);
        }
      }
    }

    void loadUiCopy();

    return () => {
      isCancelled = true;
    };
  }, [language, translationTarget]);

  function clearSource() {
    setSlideSource(null);
    setSourceError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function isSupportedUploadFile(file: File) {
    const extension = file.name.split(".").pop()?.toLowerCase();
    const pptxMimeTypes = new Set([
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-powerpoint",
    ]);

    if (extension === "pptx" || pptxMimeTypes.has(file.type)) {
      return true;
    }

    return false;
  }

  function toBase64(bytes: ArrayBuffer) {
    let binary = "";
    const view = new Uint8Array(bytes);

    for (let i = 0; i < view.length; i += 1) {
      binary += String.fromCharCode(view[i] ?? 0);
    }

    return btoa(binary);
  }

  function base64ToBlob(contentBase64: string, mimeType: string) {
    const binary = atob(contentBase64);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return new Blob([bytes], { type: mimeType });
  }

  function downloadDeck(artifact: DeckArtifact) {
    const blob = base64ToBlob(artifact.contentBase64, artifact.mimeType);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = artifact.fileName;
    anchor.rel = "noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 0);
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setSourceError(null);

    if (!isSupportedUploadFile(file)) {
      setSourceError(uiCopy.unsupportedFileMessage);
      event.currentTarget.value = "";
      return;
    }

    setIsPreparingSource(true);

    try {
      if (!isSupportedUploadFile(file)) {
        setSourceError(uiCopy.unsupportedFileMessage);
        event.currentTarget.value = "";
        return;
      }

      const content = toBase64(await file.arrayBuffer());

      setSlideSource({
        kind: "file",
        name: file.name,
        mimeType:
          file.type ||
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        encoding: "base64",
        content,
      });
    } catch (fileError) {
      setSourceError(
        fileError instanceof Error ? fileError.message : uiCopy.unsupportedFileMessage,
      );
    } finally {
      setIsPreparingSource(false);
    }
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if ((!trimmed && !slideSource) || isLoading || isTranslatingUi || isPreparingSource) {
      return;
    }

    const outgoingContent =
      trimmed ||
      `${uiCopy.translateDeckLabel}: ${slideSource?.name ?? ""}`;

    const nextUserMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: outgoingContent,
    };

    const nextMessages = [...messages, nextUserMessage];

    setMessages(nextMessages);
    setDraft("");
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages,
          language: translationTarget,
          slideSource,
        }),
      });

      const payload = (await response.json()) as
        | { reply: string; deck?: DeckArtifact }
        | { error: string };

      if (!response.ok || !("reply" in payload)) {
        throw new Error(
          "error" in payload ? payload.error : "Agent request failed.",
        );
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: payload.reply,
          attachment: "deck" in payload ? payload.deck : undefined,
        },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : uiCopy.errorFallback,
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  const canSubmit = Boolean(draft.trim() || slideSource);

  return (
    <main className="shell">
      <section className="hero">
        <div className="heroTopBar">
          <p className="eyebrow">{uiCopy.heroEyebrow}</p>
          <label className="languagePicker" aria-label={uiCopy.languageLabel}>
            <span className="globeBadge" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path
                  d="M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 0 0 0-18.5Zm5.99 5.5h-2.5a14.1 14.1 0 0 0-1.23-3.08a7.79 7.79 0 0 1 3.73 3.08ZM12 4.6c.65.86 1.43 2.13 1.92 3.65h-3.84c.49-1.52 1.27-2.79 1.92-3.65ZM4.76 13.5a7.63 7.63 0 0 1 0-3h3.01a15.83 15.83 0 0 0 0 3H4.76Zm.5 1.5h2.51c.24 1.09.66 2.15 1.23 3.08A7.79 7.79 0 0 1 5.26 15Zm2.51-6.75H5.26a7.79 7.79 0 0 1 3.74-3.08a14.1 14.1 0 0 0-1.23 3.08Zm4.23 11.15c-.65-.86-1.43-2.13-1.92-3.65h3.84c-.49 1.52-1.27 2.79-1.92 3.65Zm2.35-5.15H9.65a14.45 14.45 0 0 1 0-3h4.7c.12.5.18 1 .18 1.5s-.06 1-.18 1.5Zm-.09 3.83c.57-.93.99-1.99 1.23-3.08h2.5a7.79 7.79 0 0 1-3.73 3.08Zm1.53-4.58a15.83 15.83 0 0 0 0-3h3.01a7.63 7.63 0 0 1 0 3H15.8Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <select
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as LanguageCode)
              }
            >
              {languageOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <h1>{uiCopy.heroTitle}</h1>
        <p className="lede">{uiCopy.heroBody}</p>

        <section className="sourcePanel" aria-label={uiCopy.featureSourceTitle}>
          <div className="sourceHeader">
            <div>
              <p className="sourceEyebrow">{uiCopy.featureSourceTitle}</p>
              <p className="sourceBody">{uiCopy.featureSourceBody}</p>
            </div>
            {slideSource ? (
              <button type="button" className="ghostButton" onClick={clearSource}>
                {uiCopy.clearSourceLabel}
              </button>
            ) : null}
          </div>

          <div className="sourceControls">
            <label className="filePicker">
              <span>{uiCopy.uploadSlidesLabel}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint"
                onChange={handleFileUpload}
                disabled={isLoading || isTranslatingUi || isPreparingSource}
              />
            </label>
          </div>

          {slideSource ? (
            <p className="sourceStatus">
              {uiCopy.sourceReadyLabel}: {slideSource.name}
            </p>
          ) : null}
          {sourceError ? <p className="errorBanner">{sourceError}</p> : null}
        </section>
      </section>

      <section className="panel">
        <div className="panelHeader">
          {isLoading || isTranslatingUi ? (
            <span className="status statusBusy">{uiCopy.thinking}</span>
          ) : null}
        </div>

        <div className="conversation" aria-live="polite">
          {messages.map((message) => (
            <article
              key={message.id}
              className={
                message.role === "assistant"
                  ? "message assistant"
                  : "message user"
              }
            >
              <p className="messageRole">
                {message.role === "assistant" ? uiCopy.agent : uiCopy.you}
              </p>
              <p>{message.content}</p>
              {message.attachment ? (
                <button
                  type="button"
                  className="ghostButton"
                  onClick={() => downloadDeck(message.attachment as DeckArtifact)}
                >
                  Download slide deck
                </button>
              ) : null}
            </article>
          ))}
        </div>

        <form className="composer" onSubmit={handleSubmit}>
          <label className="srOnly" htmlFor="message">
            {uiCopy.sendLabel}
          </label>
          <div className="composerInput">
            <textarea
              id="message"
              name="message"
              rows={4}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={uiCopy.placeholder}
              disabled={isLoading || isTranslatingUi || isPreparingSource}
            />
            <button
              className="sendButton"
              type="submit"
              aria-label={slideSource ? uiCopy.translateDeckLabel : uiCopy.sendLabel}
              disabled={
                isLoading || isTranslatingUi || isPreparingSource || !canSubmit
              }
            >
              <span className="srOnly">
                {isLoading || isTranslatingUi || isPreparingSource
                  ? uiCopy.sending
                  : slideSource
                    ? uiCopy.translateDeckLabel
                    : uiCopy.send}
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M5 12l14-7-4 7 4 7-14-7zm6 0h8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
          <p className="disclaimer">{uiCopy.disclaimer}</p>
        </form>

        {error ? <p className="errorBanner">{error}</p> : null}
      </section>
    </main>
  );
}
