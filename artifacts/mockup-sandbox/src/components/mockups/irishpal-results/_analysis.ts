export interface HomeworkPhrase {
  irish: string;
  phonetic: string;
  english: string;
}

export interface GuidedStep {
  title: string;
  parentSays: string;
  childDoes: string;
  hint: string;
}

export interface AnswerCheck {
  label: string;
  content: string;
}

export type HomeworkAnalysisSubject = typeof HomeworkAnalysisSubject[keyof typeof HomeworkAnalysisSubject];


export const HomeworkAnalysisSubject = {
  Irish: 'Irish',
  Maths: 'Maths',
  English: 'English',
  SESE: 'SESE',
  Other: 'Other',
} as const;

export interface HomeworkAnalysis {
  title: string;
  subject: HomeworkAnalysisSubject;
  taskSummary: string;
  childGoal: string;
  parentExplanation: string;
  detectedHomeworkText: string;
  phrases: HomeworkPhrase[];
  guidedSteps: GuidedStep[];
  checkUnderstanding: string[];
  answerCheck: AnswerCheck;
  safetyNote: string;
  /**
     * @maxItems 180
     * @items.minLength 1
     * @items.maxLength 4000
     */
  irishSegments?: string[];
}

