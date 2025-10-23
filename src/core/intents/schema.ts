import { z } from "zod";

const SCHEMA_VERSION_V1 = "1.0.0" as const;

export const intentIds = [
  "review",
  "refactor",
  "question",
  "analyze",
  "fix",
] as const;

export type IntentId = (typeof intentIds)[number];

const SeveritySchema = z.enum(["critical", "high", "medium", "low", "info"]);

const FindingSchema = z
  .object({
    severity: SeveritySchema,
    file: z.string().min(1),
    line: z.number().int().positive().optional(),
    message: z.string().min(1),
    suggestedFix: z.string().min(1).optional(),
  })
  .strict();

const SuggestedCommitSchema = z
  .object({
    message: z.string().min(1),
    files: z.array(z.string().min(1)).nonempty(),
  })
  .strict();

export const ReviewIntentInputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    baseRevision: z.string().min(1),
    targetRevision: z.string().min(1),
    include: z.array(z.string().min(1)).optional(),
    exclude: z.array(z.string().min(1)).optional(),
    prompt: z.string().min(1).optional(),
  })
  .strict();

export const ReviewIntentOutputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    summary: z.string().min(1),
    findings: z.array(FindingSchema),
    files: z.array(z.string().min(1)),
    suggestedCommits: z.array(SuggestedCommitSchema).optional(),
    _raw: z.unknown().optional(),
  })
  .strict();

const RefactorChangeSchema = z
  .object({
    file: z.string().min(1),
    description: z.string().min(1),
  })
  .strict();

export const RefactorIntentInputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    file: z.string().min(1),
    instructions: z.string().min(1),
    context: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const RefactorIntentOutputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    summary: z.string().min(1),
    changes: z.array(RefactorChangeSchema),
    diff: z.string().min(1),
    _raw: z.unknown().optional(),
  })
  .strict();

export const QuestionIntentInputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    prompt: z.string().min(1),
    context: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const QuestionIntentOutputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    answer: z.string().min(1),
    citations: z
      .array(z.object({ title: z.string(), url: z.string().url().optional() }))
      .optional(),
    _raw: z.unknown().optional(),
  })
  .strict();

export const AnalyzeIntentInputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    scope: z.string().min(1),
    metrics: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const AnalyzeIntentOutputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    summary: z.string().min(1),
    metrics: z.record(z.string(), z.number()).optional(),
    details: z.array(z.string().min(1)).optional(),
    _raw: z.unknown().optional(),
  })
  .strict();

export const FixIntentInputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    issue: z.string().min(1),
    reproduction: z.string().optional(),
    files: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const FixIntentOutputSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    summary: z.string().min(1),
    diff: z.string().min(1),
    validation: z.array(z.string().min(1)).optional(),
    _raw: z.unknown().optional(),
  })
  .strict();

export const GenericIntentResultSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION_V1),
    agent: z.string().min(1),
    timestamp: z.number().nonnegative(),
    status: z.enum(["success", "error", "partial"]),
    data: z.record(z.string(), z.unknown()),
    _raw: z.unknown().optional(),
  })
  .strict();

export type IntentDefinition<
  InputSchema extends z.ZodTypeAny = z.ZodTypeAny,
  OutputSchema extends z.ZodTypeAny = z.ZodTypeAny,
> = {
  id: IntentId;
  description: string;
  input: InputSchema;
  output: OutputSchema;
  fallbackOutput: typeof GenericIntentResultSchema;
};

export const intentRegistry: Record<IntentId, IntentDefinition> = {
  review: {
    id: "review",
    description: "Code review with findings, severity, suggested changes",
    input: ReviewIntentInputSchema,
    output: ReviewIntentOutputSchema,
    fallbackOutput: GenericIntentResultSchema,
  },
  refactor: {
    id: "refactor",
    description: "Code transformation with structured diff output",
    input: RefactorIntentInputSchema,
    output: RefactorIntentOutputSchema,
    fallbackOutput: GenericIntentResultSchema,
  },
  question: {
    id: "question",
    description: "Contextual question and answer support",
    input: QuestionIntentInputSchema,
    output: QuestionIntentOutputSchema,
    fallbackOutput: GenericIntentResultSchema,
  },
  analyze: {
    id: "analyze",
    description: "Code analysis with metrics and insights",
    input: AnalyzeIntentInputSchema,
    output: AnalyzeIntentOutputSchema,
    fallbackOutput: GenericIntentResultSchema,
  },
  fix: {
    id: "fix",
    description: "Bug fixing workflow with diff and validation steps",
    input: FixIntentInputSchema,
    output: FixIntentOutputSchema,
    fallbackOutput: GenericIntentResultSchema,
  },
};

export const getIntentDefinition = (id: IntentId): IntentDefinition =>
  intentRegistry[id];

export const listIntentIds = (): IntentId[] => [...intentIds];

export type ReviewIntentInput = z.infer<typeof ReviewIntentInputSchema>;
export type ReviewIntentOutput = z.infer<typeof ReviewIntentOutputSchema>;
export type RefactorIntentInput = z.infer<typeof RefactorIntentInputSchema>;
export type RefactorIntentOutput = z.infer<typeof RefactorIntentOutputSchema>;
export type QuestionIntentInput = z.infer<typeof QuestionIntentInputSchema>;
export type QuestionIntentOutput = z.infer<typeof QuestionIntentOutputSchema>;
export type AnalyzeIntentInput = z.infer<typeof AnalyzeIntentInputSchema>;
export type AnalyzeIntentOutput = z.infer<typeof AnalyzeIntentOutputSchema>;
export type FixIntentInput = z.infer<typeof FixIntentInputSchema>;
export type FixIntentOutput = z.infer<typeof FixIntentOutputSchema>;
export type GenericIntentResult = z.infer<typeof GenericIntentResultSchema>;
