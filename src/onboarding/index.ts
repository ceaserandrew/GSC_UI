export { OnboardingPage } from './OnboardingPage';
export { OnboardingView } from './OnboardingView';

export { DraggableTauCompanion } from './components/DraggableTauCompanion';
export type { DraggableTauCompanionProps } from './components/DraggableTauCompanion';
export { MinimalistProfileStream } from './components/MinimalistProfileStream';
export type { MinimalistProfileStreamProps } from './components/MinimalistProfileStream';
export { OnboardingBrandMark } from './components/OnboardingBrandMark';

export {
  getCalibrationQuestions,
  getOnboardingPlatforms,
  getOnboardingStages,
  getQuickCoordinatePresets,
  pickOnboardingLang,
} from './onboardingConfig';
export {
  speakCompanionLine,
  stopCompanionSpeech,
} from './onboardingVoice';
export type { SpeakLineOptions } from './onboardingVoice';

export type {
  CalibrationOption,
  CalibrationQuestion,
  ConnectedOriginEntry,
  OnboardingCompletionPayload,
  OnboardingLanguage,
  OnboardingPassportSummary,
  OnboardingPlatformId,
  OnboardingPlatformMeta,
  OnboardingStageId,
  OnboardingViewProps,
  ProfileTraitLine,
} from './types';
