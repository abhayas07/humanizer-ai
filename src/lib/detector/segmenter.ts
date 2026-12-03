import type { DocumentBlockType } from "./types";

export interface SegmentedSentence {
  index: number;
  paragraphIndex: number;
  text: string;
  wordCount: number;
}

export interface SegmentedBlock {
  index: number;
  blockType: DocumentBlockType;
  rawText: string;
  sentences: SegmentedSentence[];
  wordCount: number;
}

export interface SegmentedDocument {
  normalizedText: string;
  blocks: SegmentedBlock[];
  sentences: SegmentedSentence[];
  bulletItemCount: number;
  numberedItemCount: number;
}

const BULLET_LINE_RE = /^\s*(?:[-*•▪◦‣–—])\s+/;
const NUMBERED_LINE_RE = /^\s*(?:\d+[.)]|[a-zA-Z][.)])\s+/;
const HEADING_LINE_RE = /^#{1,6}\s+/;

function stripListPrefix(line: string): string {
  return line
    .replace(BULLET_LINE_RE, "")
    .replace(NUMBERED_LINE_RE, "")
    .replace(HEADING_LINE_RE, "")
    .trim();
}

export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  // Protect common abbreviations and decimal numbers before splitting on sentence punctuation
  const protectedText = cleaned
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|Inc|Ltd|Co|vs|etc|e\.g|i\.e|U\.S|U\.K)\./gi, "$1__DOT__")
    .replace(/(\d)\.(\d)/g, "$1__DOT__$2");

  const rawParts = protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'“(])|(?<=[.!?])$/g)
    .map((part) => part.replace(/__DOT__/g, ".").trim())
    .filter((part) => part.length > 0);

  if (rawParts.length === 0) {
    return [cleaned];
  }
  return rawParts;
}

function classifyBlockLines(lines: string[]): {
  blockType: DocumentBlockType;
  bullets: number;
  numbered: number;
} {
  let bullets = 0;
  let numbered = 0;

  for (const line of lines) {
    if (BULLET_LINE_RE.test(line)) bullets++;
    else if (NUMBERED_LINE_RE.test(line)) numbered++;
  }

  if (bullets > 0 && bullets >= numbered) {
    return { blockType: "bullet_list", bullets, numbered };
  }
  if (numbered > 0) {
    return { blockType: "numbered_list", bullets, numbered };
  }
  if (lines.length === 1 && HEADING_LINE_RE.test(lines[0])) {
    return { blockType: "heading", bullets: 0, numbered: 0 };
  }
  const combinedWords = lines.join(" ").trim().split(/\s+/).filter(Boolean).length;
  if (lines.length === 1 && combinedWords <= 12 && !/[.!?]$/.test(lines[0].trim())) {
    return { blockType: "short_text", bullets: 0, numbered: 0 };
  }
  return { blockType: "paragraph", bullets: 0, numbered: 0 };
}

/**
 * Segments pasted or extracted documents while preserving paragraph breaks,
 * bullet lists, numbered lists, and individual sentences.
 */
export function segmentDocument(rawInput: string): SegmentedDocument {
  const normalizedText = rawInput.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalizedText) {
    return {
      normalizedText: "",
      blocks: [],
      sentences: [],
      bulletItemCount: 0,
      numberedItemCount: 0,
    };
  }

  const rawChunks = normalizedText
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  // Split mixed chunks where prose lines transition into list lines cleanly
  const blockLineGroups: string[][] = [];
  for (const chunk of rawChunks) {
    const lines = chunk
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);

    let currentGroup: string[] = [];
    let currentIsList: boolean | null = null;

    for (const line of lines) {
      const isList = BULLET_LINE_RE.test(line) || NUMBERED_LINE_RE.test(line);
      if (currentIsList !== null && currentIsList !== isList && currentGroup.length > 0) {
        blockLineGroups.push(currentGroup);
        currentGroup = [line];
      } else {
        currentGroup.push(line);
      }
      currentIsList = isList;
    }
    if (currentGroup.length > 0) {
      blockLineGroups.push(currentGroup);
    }
  }

  const blocks: SegmentedBlock[] = [];
  const allSentences: SegmentedSentence[] = [];
  let bulletItemCount = 0;
  let numberedItemCount = 0;
  let globalSentenceIdx = 0;

  blockLineGroups.forEach((lines, pIdx) => {
    const { blockType, bullets, numbered } = classifyBlockLines(lines);
    bulletItemCount += bullets;
    numberedItemCount += numbered;

    const rawText = lines.join("\n").trim();
    const sentenceStrings: string[] = [];

    if (blockType === "bullet_list" || blockType === "numbered_list") {
      for (const line of lines) {
        const itemText = stripListPrefix(line);
        const parts = splitIntoSentences(itemText);
        sentenceStrings.push(...parts);
      }
    } else {
      const joined = lines.map((l) => l.replace(HEADING_LINE_RE, "").trim()).join(" ");
      sentenceStrings.push(...splitIntoSentences(joined));
    }

    const blockSentences: SegmentedSentence[] = sentenceStrings.map((s) => {
      const wordCount = s.split(/\s+/).filter(Boolean).length;
      const item: SegmentedSentence = {
        index: globalSentenceIdx++,
        paragraphIndex: pIdx,
        text: s,
        wordCount,
      };
      allSentences.push(item);
      return item;
    });

    const wordCount = blockSentences.reduce((sum, s) => sum + s.wordCount, 0);

    blocks.push({
      index: pIdx,
      blockType,
      rawText,
      sentences: blockSentences,
      wordCount,
    });
  });

  return {
    normalizedText,
    blocks,
    sentences: allSentences,
    bulletItemCount,
    numberedItemCount,
  };
}
