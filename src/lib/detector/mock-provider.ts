import { runHeuristicAnalysis } from "./heuristic-provider";
import type { DetectionAnalysisResult, DetectorProvider } from "./types";

export class MockDetectorProvider implements DetectorProvider {
  public readonly name = "mock-detector";
  public readonly model = "mock-dev-simulator";
  public readonly mode = "mock" as const;
  public readonly isVerifiedDetector = false;
  public readonly isMock = true;

  async analyze(text: string): Promise<DetectionAnalysisResult> {
    await new Promise((resolve) => setTimeout(resolve, 180));
    const base = runHeuristicAnalysis(text);

    return {
      ...base,
      provider: this.name,
      model: this.model,
      mode: "mock",
      isVerifiedDetector: false,
      isMock: true,
      estimatedHumanLikelihood: null,
      showHumanScore: false,
      confidenceNote:
        "Development Mock Mode — simulated score for UI and API testing only.",
      methodologyNote:
        "Mock detector mode is active (`DETECTOR_PROVIDER=mock`). These scores are simulated for development testing and do not represent verified AI detection.",
    };
  }
}
