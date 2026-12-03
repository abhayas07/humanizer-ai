import JSZip from "jszip";
import { describe, expect, it, vi, afterEach } from "vitest";
import {
  DocumentParseError,
  parseUploadedDocument,
} from "@/lib/detector/document-parser";
import { runHeuristicAnalysis } from "@/lib/detector/heuristic-provider";
import { getDetectorProvider } from "@/lib/detector/provider";
import { segmentDocument } from "@/lib/detector/segmenter";
import { APP_LIMITS } from "@/lib/config/limits";

const originalDetectorProvider = process.env.DETECTOR_PROVIDER;
const originalDetectorUrl = process.env.DETECTOR_API_URL;
const originalDetectorKey = process.env.DETECTOR_API_KEY;
const originalHfKey = process.env.HUGGINGFACE_API_KEY;
const originalHfModel = process.env.HUGGINGFACE_DETECTOR_MODEL;

afterEach(() => {
  process.env.DETECTOR_PROVIDER = originalDetectorProvider;
  process.env.DETECTOR_API_URL = originalDetectorUrl;
  process.env.DETECTOR_API_KEY = originalDetectorKey;
  process.env.HUGGINGFACE_API_KEY = originalHfKey;
  process.env.HUGGINGFACE_DETECTOR_MODEL = originalHfModel;
  vi.restoreAllMocks();
});

async function createSampleDocxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "word/numbering.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
      <w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
      <w:num w:numId="10"><w:abstractNumId w:val="1"/></w:num>
      <w:num w:numId="20"><w:abstractNumId w:val="2"/></w:num>
    </w:numbering>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p><w:r><w:t>First essay paragraph explaining project scope clearly.</w:t></w:r></w:p>
        <w:p><w:pPr><w:numPr><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Bullet item one</w:t></w:r></w:p>
        <w:p><w:pPr><w:numPr><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Bullet item two</w:t></w:r></w:p>
        <w:p><w:pPr><w:numPr><w:numId w:val="20"/></w:numPr></w:pPr><w:r><w:t>Numbered step one</w:t></w:r></w:p>
      </w:body>
    </w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("segmentDocument (structure preservation)", () => {
  it("preserves paragraphs, bullet lists, numbered lists, and short sentences", () => {
    const input = [
      "Opening paragraph with two sentences. Here is the second sentence.",
      "",
      "- First bullet point.\n- Second bullet point.",
      "",
      "1. First numbered item.\n2. Second numbered item.",
      "",
      "Short note",
    ].join("\n");

    const doc = segmentDocument(input);
    expect(doc.blocks.map((b) => b.blockType)).toEqual([
      "paragraph",
      "bullet_list",
      "numbered_list",
      "short_text",
    ]);
    expect(doc.bulletItemCount).toBe(2);
    expect(doc.numberedItemCount).toBe(2);
    expect(doc.sentences.length).toBe(7);
  });
});

describe("parseUploadedDocument (TXT & DOCX)", () => {
  it("parses TXT documents while preserving line breaks", async () => {
    const buffer = Buffer.from("Paragraph one.\n\n- Bullet A\n- Bullet B", "utf8");
    const parsed = await parseUploadedDocument({
      fileName: "notes.txt",
      mimeType: "text/plain",
      buffer,
    });
    expect(parsed.sourceType).toBe("txt");
    expect(parsed.text).toContain("Paragraph one.");
    expect(parsed.text).toContain("- Bullet A");
  });

  it("parses DOCX documents and preserves paragraphs, bullets, and numbered lists", async () => {
    const buffer = await createSampleDocxBuffer();
    const parsed = await parseUploadedDocument({
      fileName: "essay.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer,
    });
    expect(parsed.sourceType).toBe("docx");
    expect(parsed.text).toContain("First essay paragraph explaining project scope clearly.");
    expect(parsed.text).toContain("- Bullet item one");
    expect(parsed.text).toContain("1. Numbered step one");
  });

  it("rejects unsupported file formats and oversized files", async () => {
    await expect(
      parseUploadedDocument({
        fileName: "script.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4"),
      }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE_TYPE" });

    const oversized = Buffer.alloc(APP_LIMITS.detectorMaxFileBytes + 1, 65);
    await expect(
      parseUploadedDocument({
        fileName: "big.txt",
        mimeType: "text/plain",
        buffer: oversized,
      }),
    ).rejects.toBeInstanceOf(DocumentParseError);
  });
});

describe("AI detector providers & honesty safeguards", () => {
  it("runs heuristic pattern analysis when no external detector is configured and omits human score", async () => {
    delete process.env.DETECTOR_PROVIDER;
    delete process.env.DETECTOR_API_URL;
    delete process.env.DETECTOR_API_KEY;
    delete process.env.HUGGINGFACE_API_KEY;
    delete process.env.HUGGINGFACE_DETECTOR_MODEL;

    const essay = `In today's fast-paced digital world, it is important to note that teams must leverage structured communication. Furthermore, adopting clear workflows plays a pivotal role in ensuring alignment.

Moreover, consistent documentation facilitates measurable progress. Ultimately, transparent reporting underscores the importance of shared goals.`;

    const result = runHeuristicAnalysis(essay);
    expect(result.mode).toBe("heuristic");
    expect(result.isVerifiedDetector).toBe(false);
    expect(result.showHumanScore).toBe(false);
    expect(result.estimatedHumanLikelihood).toBeNull();
    expect(result.uncertaintyWarning.toLowerCase()).toContain("cannot definitively prove");
    expect(result.flaggedPatterns.length).toBeGreaterThan(0);
    expect(result.paragraphSummaries.length).toBe(2);
    expect(result.sentences.length).toBe(4);
  });

  it("flags low-sample uncertainty on short sentences", () => {
    const result = runHeuristicAnalysis("Short text with only seven words here.");
    expect(result.uncertaintyWarning).toContain("< 40 words");
    expect(result.metrics.wordCount).toBe(7);
  });

  it("labels mock mode clearly and never presents mock results as real detection", async () => {
    process.env.DETECTOR_PROVIDER = "mock";
    const provider = getDetectorProvider();
    const res = await provider.analyze(
      "This is a sample paragraph for mock detector testing across multiple sentences. Second sentence follows cleanly.",
    );
    expect(res.mode).toBe("mock");
    expect(res.isMock).toBe(true);
    expect(res.isVerifiedDetector).toBe(false);
    expect(res.showHumanScore).toBe(false);
  });

  it("handles external detector calibrated scores and provider failures cleanly", async () => {
    delete process.env.DETECTOR_PROVIDER;
    process.env.DETECTOR_API_URL = "https://detector.example.test/analyze";
    process.env.DETECTOR_API_KEY = "test-secret";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ aiScore: 0.78, humanScore: 0.22 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const provider = getDetectorProvider();
    const okRes = await provider.analyze(
      "First sentence of a test document. Second sentence with enough detail for testing.",
    );
    expect(okRes.mode).toBe("external");
    expect(okRes.isVerifiedDetector).toBe(true);
    expect(okRes.estimatedAiLikelihood).toBe(78);
    expect(okRes.showHumanScore).toBe(true);
    expect(okRes.estimatedHumanLikelihood).toBe(22);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Service unavailable", { status: 503 })),
    );

    await expect(
      provider.analyze("First sentence of a test document. Second sentence follows."),
    ).rejects.toMatchObject({ statusCode: 503, code: "DETECTOR_UNAVAILABLE" });
  });
});
