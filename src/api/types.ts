// AWS Study MCP API v0 · /api/v3/api-docs
export type SessionRes = {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type SaveRequest = {
  idempotencyKey: string;
};

export type SaveResponse = {
  qaIds: string[];
};

export type QuestionRequest = {
  question: string;
};

export type MessageRes = {
  messageId: string;
  question: string;
  answer: string;
  referenceCount: number;
  createdAt: string;
};

export type SearchReq = {
  query: string;
  topK?: number;
  domain?: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  feedback?: "UNDERSTOOD" | "CONFUSED" | "WRONG";
};

export type SearchHit = {
  qaId: string;
  question: string;
  answerPreview: string;
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  tags: string[];
  latestFeedback: "UNDERSTOOD" | "CONFUSED" | "WRONG" | null;
  verification: "UNVERIFIED" | "VERIFIED";
  createdAt: string;
};

export type SearchResult = {
  results: SearchHit[];
};

export type SessionTitleReq = {
  title: string;
};

export type SessionTitleRes = {
  sessionId: string;
  title: string;
  updatedAt: string;
};

export type FeedbackReq = {
  rating: "UNDERSTOOD" | "CONFUSED" | "WRONG";
};

export type FeedbackRes = {
  qaId: string;
  latestFeedback: "UNDERSTOOD" | "CONFUSED" | "WRONG" | null;
  updatedAt: string;
};

export type CursorPageResSessionRes = {
  items: SessionRes[];
  nextCursor: string | null;
};

export type SessionDetailRes = {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  hasUnrecordedMessages: boolean;
  messages: MessageRes[];
  nextCursor: string | null;
};

export type CursorPageResQaSummary = {
  items: QaSummary[];
  nextCursor: string | null;
};

export type QaSummary = {
  qaId: string;
  question: string;
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  embeddingStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  latestFeedback: "UNDERSTOOD" | "CONFUSED" | "WRONG" | null;
  createdAt: string;
};

export type QaDetailRes = {
  qaId: string;
  question: string;
  answer: string;
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  tags: string[];
  source: "EXTERNAL_AI" | "USER" | "INTERNAL_AI";
  verification: "UNVERIFIED" | "VERIFIED";
  sourceUrl: string | null;
  embeddingStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  latestFeedback: "UNDERSTOOD" | "CONFUSED" | "WRONG" | null;
  createdAt: string;
  updatedAt: string;
};

export type DomainStat = {
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  questionCount: number;
  questionRatio: number | null;
  ratedCount: number;
  understoodCount: number;
  confusedCount: number;
  wrongCount: number;
  understoodRate: number | null;
  confusionRate: number | null;
  wrongRate: number | null;
  feedbackRate: number | null;
  taggedQuestionCount: number;
  repeatCount: number;
  repeatRate: number | null;
  recentQuestionCount: number;
  recentQuestionRatio: number | null;
  reviewScore: number | null;
  reviewPriority: "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT_DATA";
};

export type ReviewItem = {
  qaId: string;
  question: string;
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  primaryTag: string;
  reason: "CONFUSED" | "WEAK_TOPIC";
};

export type Summary = {
  analysisAvailable: boolean;
  analyzedAt: string | null;
  totalQuestions: number;
  recentQuestions: number;
  domainStats: DomainStat[];
  weakTopics: WeakTopic[];
  nextReviewItems: ReviewItem[];
};

export type WeakTopic = {
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  primaryTag: string;
  questionCount: number;
  confusedCount: number;
  confusionRate: number | null;
  repeatCount: number;
};

export type Repeated = {
  analysisAvailable: boolean;
  analyzedAt: string | null;
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  taggedQuestionCount: number;
  totalRepeatCount: number;
  repeatRate: number | null;
  repeatedTopics: RepeatedTopic[];
};

export type RepeatedTopic = {
  domain: "CONCEPTS" | "SECURITY" | "TECH" | "BILLING" | "UNCLASSIFIED";
  primaryTag: string;
  questionCount: number;
  repeatCount: number;
  lastQuestionAt: string;
};

export type SessionDeleteRes = {
  sessionId: string;
  deleted: boolean;
};

export type DeleteResult = {
  qaId: string;
  deleted: boolean;
};
