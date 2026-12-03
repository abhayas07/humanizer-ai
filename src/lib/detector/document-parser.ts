import JSZip from "jszip";
import { APP_LIMITS } from "@/lib/config/limits";

export type SupportedDocumentType = "txt" | "docx";

export interface ParsedDocument {
  text: string;
  sourceType: SupportedDocumentType;
  fileName: string;
}

export class DocumentParseError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = "DOCUMENT_PARSE_ERROR") {
    super(message);
    this.name = "DocumentParseError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    );
}

function parseNumberingMap(numberingXml: string | null): Map<string, "bullet" | "decimal"> {
  const result = new Map<string, "bullet" | "decimal">();
  if (!numberingXml) return result;

  const abstractFormats = new Map<string, "bullet" | "decimal">();
  const abstractMatches = numberingXml.matchAll(
    /<w:abstractNum\b[^>]*w:abstractNumId="([^"]+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g,
  );
  for (const match of abstractMatches) {
    const absId = match[1];
    const body = match[2];
    const isBullet = /<w:numFmt\b[^>]*w:val="bullet"/i.test(body);
    abstractFormats.set(absId, isBullet ? "bullet" : "decimal");
  }

  const numMatches = numberingXml.matchAll(
    /<w:num\b[^>]*w:numId="([^"]+)"[^>]*>[\s\S]*?<w:abstractNumId\b[^>]*w:val="([^"]+)"[\s\S]*?<\/w:num>/g,
  );
  for (const match of numMatches) {
    const numId = match[1];
    const absId = match[2];
    const fmt = abstractFormats.get(absId);
    if (fmt) {
      result.set(numId, fmt);
    }
  }

  return result;
}

export async function extractTextFromDocxBuffer(buffer: Buffer): Promise<string> {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new DocumentParseError(
      "The uploaded DOCX file appears invalid or corrupted.",
      400,
      "INVALID_DOCX",
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new DocumentParseError(
      "Could not open the uploaded DOCX archive.",
      400,
      "INVALID_DOCX",
    );
  }

  const documentFile = zip.file("word/document.xml");
  if (!documentFile) {
    throw new DocumentParseError(
      "Missing document content inside the uploaded DOCX file.",
      400,
      "INVALID_DOCX_CONTENT",
    );
  }

  const documentXml = await documentFile.async("text");
  const numberingFile = zip.file("word/numbering.xml");
  const numberingXml = numberingFile ? await numberingFile.async("text") : null;
  const numberingMap = parseNumberingMap(numberingXml);

  const paragraphMatches = documentXml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g);

  interface ExtractedBlock {
    text: string;
    isList: boolean;
  }

  const blocks: ExtractedBlock[] = [];
  const decimalCounters = new Map<string, number>();

  for (const pMatch of paragraphMatches) {
    const pXml = pMatch[0];

    const numIdMatch = pXml.match(/<w:numId\b[^>]*w:val="([^"]+)"/);
    const isListStyle = /<w:pStyle\b[^>]*w:val="List/i.test(pXml);
    const hasNumPr = /<w:numPr\b/.test(pXml);

    let withBreaks = pXml
      .replace(/<w:br\b[^>]*\/>/g, "\n")
      .replace(/<w:cr\b[^>]*\/>/g, "\n")
      .replace(/<w:tab\b[^>]*\/>/g, " ");

    // Extract text runs inside <w:t> elements
    const parts: string[] = [];
    const tokenMatches = withBreaks.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>|\n/g);
    for (const token of tokenMatches) {
      if (token[0] === "\n") {
        parts.push("\n");
      } else {
        parts.push(decodeXmlEntities(token[1]));
      }
    }
    withBreaks = "";

    const rawLine = parts.join("").replace(/[ \t]+\n/g, "\n").trim();
    if (!rawLine) continue;

    if (hasNumPr || isListStyle) {
      const numId = numIdMatch?.[1] ?? "default";
      const listKind = numberingMap.get(numId) ?? "bullet";
      if (listKind === "decimal") {
        const nextNum = (decimalCounters.get(numId) ?? 0) + 1;
        decimalCounters.set(numId, nextNum);
        blocks.push({ text: `${nextNum}. ${rawLine}`, isList: true });
      } else {
        blocks.push({ text: `- ${rawLine}`, isList: true });
      }
    } else {
      blocks.push({ text: rawLine, isList: false });
    }
  }

  const chunks: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const current = blocks[i];
    const prev = i > 0 ? blocks[i - 1] : null;
    if (!prev) {
      chunks.push(current.text);
    } else if (current.isList && prev.isList) {
      chunks.push(`\n${current.text}`);
    } else {
      chunks.push(`\n\n${current.text}`);
    }
  }

  return chunks.join("").trim();
}

export function detectDocumentType(fileName: string, mimeType = ""): SupportedDocumentType {
  const lowerName = fileName.trim().toLowerCase();
  const lowerMime = mimeType.trim().toLowerCase();

  if (lowerName.endsWith(".txt") || lowerMime === "text/plain") {
    return "txt";
  }

  if (
    lowerName.endsWith(".docx") ||
    lowerMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }

  throw new DocumentParseError(
    "Unsupported file format. Please upload a .txt or .docx file.",
    415,
    "UNSUPPORTED_FILE_TYPE",
  );
}

export async function parseUploadedDocument(params: {
  fileName: string;
  mimeType?: string;
  buffer: Buffer;
}): Promise<ParsedDocument> {
  if (params.buffer.length === 0) {
    throw new DocumentParseError(
      "The uploaded file is empty.",
      400,
      "EMPTY_FILE",
    );
  }

  if (params.buffer.length > APP_LIMITS.detectorMaxFileBytes) {
    const maxMb = (APP_LIMITS.detectorMaxFileBytes / (1024 * 1024)).toFixed(1);
    throw new DocumentParseError(
      `File exceeds the ${maxMb} MB upload limit.`,
      413,
      "FILE_TOO_LARGE",
    );
  }

  const sourceType = detectDocumentType(params.fileName, params.mimeType);

  let extractedText = "";
  if (sourceType === "txt") {
    extractedText = params.buffer
      .toString("utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim();
  } else {
    extractedText = await extractTextFromDocxBuffer(params.buffer);
  }

  if (!extractedText) {
    throw new DocumentParseError(
      "No readable text was found inside the uploaded document.",
      400,
      "EMPTY_DOCUMENT_TEXT",
    );
  }

  return {
    text: extractedText,
    sourceType,
    fileName: params.fileName,
  };
}
