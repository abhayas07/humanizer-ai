import { ExternalDetectorProvider } from "./external-provider";
import { HeuristicPatternProvider } from "./heuristic-provider";
import { MockDetectorProvider } from "./mock-provider";
import type { DetectorMode, DetectorProvider } from "./types";

export interface DetectorRuntimeInfo {
  detectorMode: DetectorMode;
  provider: string;
  model: string;
  isVerifiedDetector: boolean;
  isMock: boolean;
}

export function getDetectorProvider(): DetectorProvider {
  const forced = process.env.DETECTOR_PROVIDER?.trim().toLowerCase();
  if (forced === "mock") {
    return new MockDetectorProvider();
  }

  const customUrl = process.env.DETECTOR_API_URL?.trim();
  const customKey = process.env.DETECTOR_API_KEY?.trim();
  if (customUrl && customKey) {
    return new ExternalDetectorProvider({
      kind: "custom",
      endpointUrl: customUrl,
      apiKey: customKey,
      providerName: process.env.DETECTOR_PROVIDER_NAME?.trim() || "external-detector",
      modelName: process.env.DETECTOR_MODEL_NAME?.trim() || "validated-classifier",
    });
  }

  const hfKey = process.env.HUGGINGFACE_API_KEY?.trim();
  const hfModel = process.env.HUGGINGFACE_DETECTOR_MODEL?.trim();
  if (hfKey && hfModel) {
    return new ExternalDetectorProvider({
      kind: "huggingface",
      endpointUrl: `https://router.huggingface.co/hf-inference/models/${hfModel}`,
      apiKey: hfKey,
      providerName: "huggingface-detector",
      modelName: hfModel,
    });
  }

  return new HeuristicPatternProvider();
}

export function getDetectorRuntimeInfo(): DetectorRuntimeInfo {
  const provider = getDetectorProvider();
  return {
    detectorMode: provider.mode,
    provider: provider.name,
    model: provider.model,
    isVerifiedDetector: provider.isVerifiedDetector,
    isMock: provider.isMock,
  };
}
