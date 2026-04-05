import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import JSZip from "jszip";
import { GoogleGenAI } from "@google/genai";
import { PDFParse } from "pdf-parse";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
const geminiModel = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
const systemPrompt =
  process.env.GEMINI_SYSTEM_PROMPT ??
  "You are a product training coach for a live website. Give concise, practical, accurate answers and default to actionable teaching.";
const uiTranslationSchema = {
  name: "ui_translation",
  type: "json_schema",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      siteLabel: { type: "string" },
      languageLabel: { type: "string" },
      heroEyebrow: { type: "string" },
      heroTitle: { type: "string" },
      heroBody: { type: "string" },
      featureSourceTitle: { type: "string" },
      featureSourceBody: { type: "string" },
      uploadSlidesLabel: { type: "string" },
      slidesLinkLabel: { type: "string" },
      slidesLinkPlaceholder: { type: "string" },
      addLinkLabel: { type: "string" },
      sourceReadyLabel: { type: "string" },
      clearSourceLabel: { type: "string" },
      unsupportedFileMessage: { type: "string" },
      slidesLinkErrorMessage: { type: "string" },
      translateDeckLabel: { type: "string" },
      thinking: { type: "string" },
      agent: { type: "string" },
      you: { type: "string" },
      sendLabel: { type: "string" },
      placeholder: { type: "string" },
      helperText: { type: "string" },
      sending: { type: "string" },
      send: { type: "string" },
      initialAssistantMessage: { type: "string" },
      errorFallback: { type: "string" },
    },
    required: [
      "siteLabel",
      "languageLabel",
      "heroEyebrow",
      "heroTitle",
      "heroBody",
      "featureSourceTitle",
      "featureSourceBody",
      "uploadSlidesLabel",
      "slidesLinkLabel",
      "slidesLinkPlaceholder",
      "addLinkLabel",
      "sourceReadyLabel",
      "clearSourceLabel",
      "unsupportedFileMessage",
      "slidesLinkErrorMessage",
      "translateDeckLabel",
      "thinking",
      "agent",
      "you",
      "sendLabel",
      "placeholder",
      "helperText",
      "sending",
      "send",
      "initialAssistantMessage",
      "errorFallback",
    ],
  },
} as const;
const translatedTextSchema = {
  name: "translated_text",
  type: "json_schema",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      translation: { type: "string" },
    },
    required: ["translation"],
  },
} as const;
const translatedSlideSchema = {
  name: "translated_slide",
  type: "json_schema",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      translation: { type: "string" },
    },
    required: ["translation"],
  },
} as const;
const uiTranslationKeys = [
  "siteLabel",
  "languageLabel",
  "heroEyebrow",
  "heroTitle",
  "heroBody",
  "featureSourceTitle",
  "featureSourceBody",
  "uploadSlidesLabel",
  "slidesLinkLabel",
  "slidesLinkPlaceholder",
  "addLinkLabel",
  "sourceReadyLabel",
  "clearSourceLabel",
  "unsupportedFileMessage",
  "slidesLinkErrorMessage",
  "translateDeckLabel",
  "thinking",
  "agent",
  "you",
  "sendLabel",
  "placeholder",
  "helperText",
  "sending",
  "send",
  "initialAssistantMessage",
  "errorFallback"
] as const;

function extractJsonObject(text: string) {
  const fencedMatch = text.match(/```json\s*([\s\S]*?)```/i);
  const rawText = fencedMatch ? fencedMatch[1] : text;
  const firstBrace = rawText.indexOf("{");
  const lastBrace = rawText.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Translation response did not contain a JSON object.");
  }

  return JSON.parse(rawText.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
}

function validateUiTranslation(candidate: Record<string, unknown>) {
  const normalized = {} as Record<(typeof uiTranslationKeys)[number], string>;

  for (const key of uiTranslationKeys) {
    const value = candidate[key];

    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`Missing translated field: ${key}`);
    }

    normalized[key] = value.trim();
  }

  return normalized;
}

function validateTranslatedText(candidate: Record<string, unknown>) {
  const value = candidate.translation;

  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Missing translated text.");
  }

  return value.trim();
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function normalizeSlideBlocks(text: string) {
  return text
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function parseSlideLines(text: string) {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const bulletMatch = line.match(/^([•\-*])\s+(.*)$/);
      if (bulletMatch) {
        return {
          kind: "bullet" as const,
          text: bulletMatch[2] ?? "",
          level: 0,
        };
      }

      const numberedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
      if (numberedMatch) {
        return {
          kind: "numbered" as const,
          text: numberedMatch[2] ?? "",
          level: 0,
          startAt: Number(numberedMatch[1] ?? 1),
        };
      }

      return {
        kind: "text" as const,
        text: line,
      };
    });
}

function renderSlideBody(text: string) {
  const lines = parseSlideLines(text);

  if (!lines.length) {
    return `<a:p><a:r><a:t xml:space="preserve"> </a:t></a:r></a:p>`;
  }

  return lines
    .map((line) => {
      const escaped = escapeXml(line.text);

      if (line.kind === "bullet") {
        return `<a:p><a:pPr marL="342900" indent="-228600"><a:buChar char="•"/></a:pPr><a:r><a:rPr lang="en-US" sz="1800"/><a:t xml:space="preserve">${escaped}</a:t></a:r></a:p>`;
      }

      if (line.kind === "numbered") {
        return `<a:p><a:pPr marL="342900" indent="-228600"><a:buAutoNum type="arabicPeriod" startAt="${line.startAt}"/></a:pPr><a:r><a:rPr lang="en-US" sz="1800"/><a:t xml:space="preserve">${escaped}</a:t></a:r></a:p>`;
      }

      return `<a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t xml:space="preserve">${escaped}</a:t></a:r></a:p>`;
    })
    .join("");
}

function replaceSlideXmlText(xml: string, translatedText: string) {
  const translatedLines = translatedText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  let lineIndex = 0;

  return xml.replace(/<a:p\b[\s\S]*?<\/a:p>/g, (paragraph) => {
    const nextLine = translatedLines[lineIndex] ?? "";
    lineIndex += 1;

    if (!nextLine) {
      return paragraph;
    }

    const escaped = escapeXml(nextLine);
    const paragraphProps = paragraph.match(/<a:pPr[\s\S]*?<\/a:pPr>/)?.[0] ?? "";
    const firstRunProps = paragraph.match(/<a:rPr\b[^>]*\/>/)?.[0] ?? "";

    return `<a:p>${paragraphProps}<a:r>${firstRunProps ? firstRunProps : '<a:rPr lang="en-US" sz="1800"/>'}<a:t xml:space="preserve">${escaped}</a:t></a:r></a:p>`;
  });
}

function createSlideFrame(slideTitle: string, slideBody: string, slideIndex: number) {
  const safeTitle = escapeXml(slideTitle.trim() || `Slide ${slideIndex}`);
  const safeBody = slideBody.trim();
  const accent = slideIndex % 3 === 0 ? "0E7490" : slideIndex % 2 === 0 ? "2D6CDF" : "F28C28";

  return `    <p:bg>
      <p:bgPr>
        <a:solidFill>
          <a:srgbClr val="F7F3EA"/>
        </a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" y="0"/>
        </a:xfrm>
      </p:grpSpPr>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Accent Bar"/>
          <p:cNvSpPr txBox="0"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="0" y="0"/>
            <a:ext cx="685800" cy="6858000"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="${accent}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="3" name="Header Block"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="914400" y="457200"/>
            <a:ext cx="10972800" cy="1143000"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/>
          <a:lstStyle/>
          <a:p>
            <a:pPr>
              <a:defRPr sz="3000" b="1"/>
            </a:pPr>
            <a:r>
              <a:rPr lang="en-US" sz="3000" b="1"/>
              <a:t xml:space="preserve">${safeTitle}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="4" name="Body"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="914400" y="1828800"/>
            <a:ext cx="10972800" cy="4572000"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" vertOverflow="clip"/>
          <a:lstStyle/>
          ${renderSlideBody(safeBody)}
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="5" name="Footer"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="914400" y="6210000"/>
            <a:ext cx="10972800" cy="228600"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/>
          <a:lstStyle/>
          <a:p>
            <a:r><a:rPr lang="en-US" sz="1200" i="1"/><a:t xml:space="preserve">Translated slide ${slideIndex}</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>`;
}

function createCoverSlideXml(deckTitle: string, subtitle: string, sourceName: string) {
  const safeDeckTitle = escapeXml(deckTitle.trim() || "Translated Deck");
  const safeSubtitle = escapeXml(subtitle.trim());
  const safeSourceName = escapeXml(sourceName.trim());

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:gradFill rotWithShape="1">
          <a:gsLst>
            <a:gs pos="0"><a:srgbClr val="F7F3EA"/></a:gs>
            <a:gs pos="100000"><a:srgbClr val="EFE5D1"/></a:gs>
          </a:gsLst>
          <a:lin ang="5400000" scaled="1"/>
        </a:gradFill>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" y="0"/>
        </a:xfrm>
      </p:grpSpPr>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Hero block"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="914400" y="914400"/>
            <a:ext cx="5486400" cy="5486400"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="2D6CDF"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
          <a:effectLst>
            <a:outerShdw blurRad="38100" dist="152400" dir="5400000" algn="ctr" rotWithShape="0">
              <a:srgbClr val="000000"><a:alpha val="18000"/></a:srgbClr>
            </a:outerShdw>
          </a:effectLst>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="3" name="Accent circle"/>
          <p:cNvSpPr txBox="0"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="5943600" y="762000"/>
            <a:ext cx="2286000" cy="2286000"/>
          </a:xfrm>
          <a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="F28C28"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
          <a:effectLst>
            <a:outerShdw blurRad="38100" dist="152400" dir="5400000" algn="ctr" rotWithShape="0">
              <a:srgbClr val="000000"><a:alpha val="16000"/></a:srgbClr>
            </a:outerShdw>
          </a:effectLst>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="4" name="Title"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="1097280" y="1828800"/>
            <a:ext cx="9450000" cy="1830000"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="3600" b="1"/></a:pPr>
            <a:r><a:rPr lang="en-US" sz="3600" b="1"/><a:t xml:space="preserve">${safeDeckTitle}</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="5" name="Subtitle"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="1097280" y="3150000"/>
            <a:ext cx="9450000" cy="914400"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/>
          <a:lstStyle/>
          <a:p>
            <a:r><a:rPr lang="en-US" sz="1800"/><a:t xml:space="preserve">${safeSubtitle}</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="6" name="Source tag"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="1097280" y="4267200"/>
            <a:ext cx="5486400" cy="685800"/>
          </a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:ln><a:solidFill><a:srgbClr val="D7C8AD"/></a:solidFill></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" anchor="ctr"/>
          <a:lstStyle/>
          <a:p>
            <a:r><a:rPr lang="en-US" sz="1400" b="1"/><a:t xml:space="preserve">${safeSourceName}</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr>
    <a:masterClrMapping/>
  </p:clrMapOvr>
</p:sld>`;
}

function createBlankLayoutXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr>
    <a:masterClrMapping/>
  </p:clrMapOvr>
</p:sldLayout>`;
}

function createSlideMasterXml(slideLayoutCount: number) {
  const layoutIds = Array.from({ length: slideLayoutCount }, (_value, index) => {
    const relId = index + 1;
    return `<p:sldLayoutId id="${2147483648 + index}" r:id="rId${relId}"/>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill>
          <a:srgbClr val="F9F6EF"/>
        </a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap>
    <a:masterClrMapping/>
  </p:clrMap>
  <p:sldLayoutIdLst>
    ${layoutIds}
  </p:sldLayoutIdLst>
</p:sldMaster>`;
}

function createThemeXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme">
  <a:themeElements>
    <a:clrScheme name="Office">
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1F1F1F"/></a:dk2>
      <a:lt2><a:srgbClr val="F3F0E8"/></a:lt2>
      <a:accent1><a:srgbClr val="2D6CDF"/></a:accent1>
      <a:accent2><a:srgbClr val="F28C28"/></a:accent2>
      <a:accent3><a:srgbClr val="2E8B57"/></a:accent3>
      <a:accent4><a:srgbClr val="C94C4C"/></a:accent4>
      <a:accent5><a:srgbClr val="7A5AF8"/></a:accent5>
      <a:accent6><a:srgbClr val="0E7490"/></a:accent6>
      <a:hlink><a:srgbClr val="0563C1"/></a:hlink>
      <a:folHlink><a:srgbClr val="954F72"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Office">
      <a:majorFont>
        <a:latin typeface="Aptos Display"/>
        <a:ea typeface=""/>
        <a:cs typeface=""/>
      </a:majorFont>
      <a:minorFont>
        <a:latin typeface="Aptos"/>
        <a:ea typeface=""/>
        <a:cs typeface=""/>
      </a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:fillStyleLst>
      <a:lnStyleLst>
        <a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>
        <a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>
        <a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>
      </a:lnStyleLst>
      <a:effectStyleLst>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
      </a:effectStyleLst>
      <a:bgFillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;
}

function createPresentationXml(slideCount: number) {
  const slideIds = Array.from({ length: slideCount }, (_value, index) => {
    const relId = index + 1;
    return `<p:sldId id="${256 + index}" r:id="rId${relId}"/>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId${slideCount + 1}"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
    ${slideIds}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;
}

function createContentTypesXml(slideCount: number) {
  const slideOverrides = Array.from({ length: slideCount }, (_value, index) => {
    const slideNumber = index + 1;
    return `<Override PartName="/ppt/slides/slide${slideNumber}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`;
}

function createRelsXml(target: string) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="${target}"/>
</Relationships>`;
}

function createPresentationRelsXml(slideCount: number) {
  const slideRelationships = Array.from({ length: slideCount }, (_value, index) => {
    const slideNumber = index + 1;
    return `<Relationship Id="rId${slideNumber}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${slideNumber}.xml"/>`;
  }).join("");

  const masterRelId = slideCount + 1;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRelationships}
  <Relationship Id="rId${masterRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
</Relationships>`;
}

function createSlideMasterRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;
}

function createSlideLayoutRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;
}

async function createPptxDeck(slides: string[], deckName: string) {
  const zip = new JSZip();
  const coverTitle = "Translated Slide Deck";
  const coverSubtitle = `${slides.length} translated slide${slides.length === 1 ? "" : "s"} from the source deck.`;
  const sourceName = deckName.replace(/-[^-]+$/, "") || deckName;
  const totalSlides = slides.length + 1;

  zip.file("[Content_Types].xml", createContentTypesXml(totalSlides));
  zip.folder("_rels")?.file(".rels", createRelsXml("ppt/presentation.xml"));
  zip.file("ppt/presentation.xml", createPresentationXml(totalSlides));
  zip.folder("ppt")?.folder("_rels")?.file("presentation.xml.rels", createPresentationRelsXml(totalSlides));
  zip.folder("ppt")?.folder("slides")?.folder("_rels");
  zip.folder("ppt")?.folder("slideMasters")?.folder("_rels");
  zip.folder("ppt")?.folder("slideLayouts")?.folder("_rels");
  zip.file("ppt/slideMasters/slideMaster1.xml", createSlideMasterXml(1));
  zip.file("ppt/slideMasters/_rels/slideMaster1.xml.rels", createSlideMasterRelsXml());
  zip.file("ppt/slideLayouts/slideLayout1.xml", createBlankLayoutXml());
  zip.file("ppt/slideLayouts/_rels/slideLayout1.xml.rels", createSlideLayoutRelsXml());
  zip.file("ppt/theme/theme1.xml", createThemeXml());

  zip.file(
    "ppt/slides/slide1.xml",
    createCoverSlideXml(coverTitle, coverSubtitle, sourceName),
  );
  zip.file(
    "ppt/slides/_rels/slide1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
  );

  slides.forEach((slideText, index) => {
    const slideNumber = index + 2;
    const lines = slideText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const title = lines.shift() ?? `Slide ${slideNumber}`;
    const body = lines.join("\n");

    zip.file(`ppt/slides/slide${slideNumber}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
${createSlideFrame(title, body, slideNumber)}
  </p:cSld>
  <p:clrMapOvr>
    <a:masterClrMapping/>
  </p:clrMapOvr>
</p:sld>`);
    zip.file(
      `ppt/slides/_rels/slide${slideNumber}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    );
  });

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const safeDeckName = deckName.trim() || "translated-deck";
  return {
    fileName: `${safeDeckName}.pptx`,
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    contentBase64: buffer.toString("base64"),
  };
}

async function createStyledPptxDeckFromSource(
  sourceBuffer: Buffer,
  translatedSlides: string[],
  deckName: string,
) {
  const zip = await JSZip.loadAsync(sourceBuffer);
  const slideFiles = Object.keys(zip.files)
    .filter((filePath) => /^ppt\/slides\/slide\d+\.xml$/i.test(filePath))
    .sort((left, right) => {
      const leftMatch = left.match(/slide(\d+)\.xml$/i);
      const rightMatch = right.match(/slide(\d+)\.xml$/i);
      const leftIndex = Number(leftMatch?.[1] ?? 0);
      const rightIndex = Number(rightMatch?.[1] ?? 0);

      return leftIndex - rightIndex;
    });

  if (slideFiles.length !== translatedSlides.length) {
    throw new Error(
      "The translated slide count does not match the source deck. Try uploading a cleaner deck export.",
    );
  }

  for (let index = 0; index < slideFiles.length; index += 1) {
    const slidePath = slideFiles[index];
    const translatedSlide = translatedSlides[index] ?? "";
    const entry = zip.file(slidePath);

    if (!entry) {
      continue;
    }

    const xml = await entry.async("string");
    const updatedXml = replaceSlideXmlText(xml, translatedSlide);
    zip.file(slidePath, updatedXml);
  }

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const safeDeckName = deckName.trim() || "translated-deck";

  return {
    fileName: `${safeDeckName}.pptx`,
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    contentBase64: buffer.toString("base64"),
  };
}

async function extractPptxSlideTexts(buffer: Buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((filePath) => /^ppt\/slides\/slide\d+\.xml$/i.test(filePath))
    .sort((left, right) => {
      const leftMatch = left.match(/slide(\d+)\.xml$/i);
      const rightMatch = right.match(/slide(\d+)\.xml$/i);
      const leftIndex = Number(leftMatch?.[1] ?? 0);
      const rightIndex = Number(rightMatch?.[1] ?? 0);

      return leftIndex - rightIndex;
    });

  const slideTexts: string[] = [];

  for (const slidePath of slideFiles) {
    const entry = zip.file(slidePath);

    if (!entry) {
      continue;
    }

    const xml = await entry.async("string");
    const slideText = extractParagraphText(xml);

    if (slideText.trim()) {
      slideTexts.push(slideText.trim());
    } else {
      slideTexts.push("");
    }
  }

  return slideTexts;
}

async function translateSlideBlock(
  provider: LlmProvider,
  language: string,
  slideText: string,
  instruction?: string,
) {
  const system = [
    "You translate one presentation slide.",
    `Rewrite the slide in ${language}.`,
    "Preserve the slide's meaning, line breaks, headings, numbering, and concise labels.",
    "Preserve the same number of lines as the source slide.",
    "Return only the translated slide text in JSON.",
    "Do not add commentary, notes, or extra formatting.",
  ].join(" ");

  const input = [
    instruction ? `User direction: ${instruction}` : "User direction: translate the slide.",
    "",
    "Slide text:",
    slideText,
  ].join("\n");

  const translationResponse = await provider.client.models.generateContent({
    model: provider.model,
    contents: input,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseSchema: translatedSlideSchema.schema,
    },
  });

  const outputText = translationResponse.text?.trim();

  if (!outputText) {
    throw new Error("The model returned an empty slide translation.");
  }

  return validateTranslatedText(extractJsonObject(outputText));
}

type LlmProvider =
  | {
      client: GoogleGenAI;
      model: string;
    };

type SlideSource =
  | {
      kind: "file";
      name: string;
      mimeType: string;
      encoding: "base64";
      content: string;
    }
;

function decodeXmlEntities(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

function extractParagraphText(xml: string) {
  const paragraphs = xml.match(/<a:p[\s\S]*?<\/a:p>/g) ?? [];
  const lines = paragraphs
    .map((paragraph) =>
      [...paragraph.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)]
        .map((match) => decodeXmlEntities(match[1] ?? "").trim())
        .filter(Boolean)
        .join(" "),
    )
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.join("\n");
}

async function extractPdfText(buffer: Buffer) {
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    return result.text.trim();
  } finally {
    await parser.destroy();
  }
}

async function extractPptxText(buffer: Buffer) {
  const slideTexts = await extractPptxSlideTexts(buffer);

  return slideTexts.filter(Boolean).join("\n\n").trim();
}

async function translateFeatureSlides(
  provider: LlmProvider,
  language: string,
  slideSource: SlideSource,
  instruction?: string,
) {
  const sourceSlides = await extractPptxSlideTexts(Buffer.from(slideSource.content, "base64"));

  if (!sourceSlides.length) {
    throw new Error("Could not find any slide content to translate.");
  }

  const translatedSlides: string[] = [];

  for (const slideText of sourceSlides) {
    const translatedSlide = await translateSlideBlock(
      provider,
      language,
      slideText,
      instruction,
    );
    translatedSlides.push(translatedSlide);
  }

  const sourceName =
    path.parse(slideSource.name || "translated-deck").name;
  const safeSourceName =
    sourceName.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() ||
    "translated-deck";
  const safeLanguage =
    language.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() ||
    "translation";
  const deckBaseName = `${safeSourceName}-${safeLanguage}`;
  const deck = await createStyledPptxDeckFromSource(
    Buffer.from(slideSource.content, "base64"),
    translatedSlides,
    deckBaseName,
  );

  return {
    reply: `Translated ${translatedSlides.length} slide${translatedSlides.length === 1 ? "" : "s"} into ${language}.`,
    deck,
  };
}

function createClient() {
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (geminiApiKey) {
    return {
      client: new GoogleGenAI({ apiKey: geminiApiKey }),
      model: geminiModel,
    } as const;
  }

  throw new Error(
    "Missing GEMINI_API_KEY. Add it to your environment before starting the server.",
  );
}

async function translateUiCopy(
  provider: LlmProvider,
  language: string,
  source: Record<string, string>,
) {
  const system = [
    "You translate website UI copy.",
    "Return only JSON that matches the provided schema.",
    "Translate every visible string fully into the target language.",
    "Keep product names unchanged and keep labels concise.",
  ].join(" ");
  const input = `Target language: ${language}\n\nSource UI JSON:\n${JSON.stringify(source, null, 2)}`;

  const translationResponse = await provider.client.models.generateContent({
    model: provider.model,
    contents: input,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseSchema: uiTranslationSchema.schema,
    },
  });

  const outputText = translationResponse.text?.trim();

  if (!outputText) {
    throw new Error("The model returned an empty translation response.");
  }

  return validateUiTranslation(extractJsonObject(outputText));
}

async function translatePlainText(
  provider: LlmProvider,
  language: string,
  text: string,
) {
  const system = [
    "You translate assistant replies for a website.",
    "Return only JSON that matches the provided schema.",
    "Translate the full text naturally into the target language.",
    "Do not add commentary, notes, or extra formatting.",
  ].join(" ");
  const input = `Target language: ${language}\n\nText:\n${text}`;

  const translationResponse = await provider.client.models.generateContent({
    model: provider.model,
    contents: input,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseSchema: translatedTextSchema.schema,
    },
  });

  const outputText = translationResponse.text?.trim();

  if (!outputText) {
    throw new Error("The model returned an empty translated reply.");
  }

  return validateTranslatedText(extractJsonObject(outputText));
}

app.use(express.json({ limit: "5mb" }));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.post("/api/agent", async (request, response) => {
  const { messages, language, slideSource } = request.body as {
    messages?: Array<{ role: "user" | "assistant"; content: string }>;
    language?: string;
    slideSource?: SlideSource;
  };

  if (!messages?.length) {
    response.status(400).json({ error: "Please provide at least one chat message." });
    return;
  }

  try {
    const client = createClient();

    if (slideSource) {
      const userInstruction =
        [...messages].reverse().find((message) => message.role === "user")?.content?.trim() ?? "";
      const result = await translateFeatureSlides(
        client,
        language || "English",
        slideSource,
        userInstruction,
      );

      response.json({
        reply:
          result.reply ||
          "Your translated slide deck is ready for download.",
        deck: result.deck,
      });
      return;
    }

    const transcript = messages
      .map(
        (message) =>
          `${message.role === "user" ? "User" : "Assistant"}: ${message.content}`,
      )
      .join("\n\n");

    const prompt = [
      systemPrompt,
      `Write the reply in ${language || "English"}.`,
      "Do not mix languages unless the user explicitly asks for a different language.",
      "Return only the assistant reply text.",
    ].join("\n");

    const agentResponse = await client.client.models.generateContent({
      model: client.model,
      contents: transcript,
      config: {
        systemInstruction: prompt,
      },
    });

    const reply = agentResponse.text?.trim() ?? "";

    if (!reply) {
      response.status(502).json({
        error: "The model returned an empty response. Try again or adjust the prompt."
      });
      return;
    }

    const finalReply =
      language && language !== "English"
        ? await translatePlainText(client, language, reply)
        : reply;

    response.json({ reply: finalReply });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error while contacting Gemini.";

    response.status(500).json({ error: message });
  }
});

app.post("/api/translate-ui", async (request, response) => {
  const { language, source } = request.body as {
    language?: string;
    source?: Record<string, string>;
  };

  if (!language || !source) {
    response.status(400).json({
      error: "Please provide both a target language and source UI copy."
    });
    return;
  }

  try {
    const client = createClient();
    const translation = await translateUiCopy(client, language, source);
    response.json({ translation });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error while translating the UI.";

    response.status(500).json({ error: message });
  }
});

const clientDistPath = path.resolve(__dirname, "../dist");

app.use(express.static(clientDistPath));

app.get("*", (_request, response) => {
  response.sendFile(path.join(clientDistPath, "index.html"));
});

app.listen(port, host, () => {
  console.log(`Agent server listening on http://${host}:${port}`);
});
