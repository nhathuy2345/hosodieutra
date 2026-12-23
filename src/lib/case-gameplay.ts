export interface InterrogationQuestion {
  id: string;
  prompt: string;
  response: string;
  required_clue_ids: string[];
  unlocks_after: string[];
}

export interface SuspectInterrogation {
  suspect_id: string;
  intro: string;
  questions: InterrogationQuestion[];
}

export interface CaseGameplayPublicScript {
  intro: string;
  interrogations: SuspectInterrogation[];
}

export interface CaseGameplaySolution {
  culprit_suspect_id: string;
  key_clue_ids: string[];
  required_links: { from_clue_id: string; to_clue_id: string }[];
  required_interrogation_ids: string[];
  endings: {
    wrong: { title: string; body: string };
    incomplete: { title: string; body: string };
    proven: { title: string; body: string };
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

export function parseCaseGameplayPublicScript(
  value: unknown
): CaseGameplayPublicScript | null {
  if (!isRecord(value) || !isString(value.intro) || !Array.isArray(value.interrogations)) {
    return null;
  }

  const suspectIds = new Set<string>();
  const questionIds = new Set<string>();
  const interrogations: SuspectInterrogation[] = [];

  for (const rawInterrogation of value.interrogations) {
    if (
      !isRecord(rawInterrogation) ||
      !isString(rawInterrogation.suspect_id) ||
      !isString(rawInterrogation.intro) ||
      !Array.isArray(rawInterrogation.questions) ||
      suspectIds.has(rawInterrogation.suspect_id)
    ) {
      return null;
    }

    suspectIds.add(rawInterrogation.suspect_id);
    const questions: InterrogationQuestion[] = [];

    for (const rawQuestion of rawInterrogation.questions) {
      if (
        !isRecord(rawQuestion) ||
        !isString(rawQuestion.id) ||
        !isString(rawQuestion.prompt) ||
        !isString(rawQuestion.response) ||
        !isStringArray(rawQuestion.required_clue_ids) ||
        !isStringArray(rawQuestion.unlocks_after) ||
        questionIds.has(rawQuestion.id)
      ) {
        return null;
      }

      questionIds.add(rawQuestion.id);
      questions.push({
        id: rawQuestion.id,
        prompt: rawQuestion.prompt,
        response: rawQuestion.response,
        required_clue_ids: rawQuestion.required_clue_ids,
        unlocks_after: rawQuestion.unlocks_after,
      });
    }

    if (questions.length === 0) return null;
    interrogations.push({
      suspect_id: rawInterrogation.suspect_id,
      intro: rawInterrogation.intro,
      questions,
    });
  }

  if (interrogations.length === 0) return null;

  for (const interrogation of interrogations) {
    for (const question of interrogation.questions) {
      if (question.unlocks_after.some((id) => !questionIds.has(id))) return null;
    }
  }

  return { intro: value.intro, interrogations };
}

export function parseCaseGameplaySolution(
  value: unknown
): CaseGameplaySolution | null {
  if (
    !isRecord(value) ||
    !isString(value.culprit_suspect_id) ||
    !isStringArray(value.key_clue_ids) ||
    !isStringArray(value.required_interrogation_ids) ||
    !Array.isArray(value.required_links) ||
    !isRecord(value.endings)
  ) {
    return null;
  }

  const requiredLinks: CaseGameplaySolution['required_links'] = [];
  for (const rawLink of value.required_links) {
    if (
      !isRecord(rawLink) ||
      !isString(rawLink.from_clue_id) ||
      !isString(rawLink.to_clue_id) ||
      rawLink.from_clue_id === rawLink.to_clue_id
    ) {
      return null;
    }
    requiredLinks.push({
      from_clue_id: rawLink.from_clue_id,
      to_clue_id: rawLink.to_clue_id,
    });
  }

  const endingNames = ['wrong', 'incomplete', 'proven'] as const;
  const endings = {} as CaseGameplaySolution['endings'];
  for (const endingName of endingNames) {
    const ending = value.endings[endingName];
    if (
      !isRecord(ending) ||
      !isString(ending.title) ||
      !isString(ending.body)
    ) {
      return null;
    }
    endings[endingName] = { title: ending.title, body: ending.body };
  }

  return {
    culprit_suspect_id: value.culprit_suspect_id,
    key_clue_ids: value.key_clue_ids,
    required_links: requiredLinks,
    required_interrogation_ids: value.required_interrogation_ids,
    endings,
  };
}

export function validateCaseGameplayReferences(
  script: CaseGameplayPublicScript,
  solution: CaseGameplaySolution,
  suspectIds: Set<string>,
  clueIds: Set<string>,
  linkPairs: Set<string>
): string[] {
  const errors: string[] = [];
  const scriptSuspectIds = new Set(script.interrogations.map(({ suspect_id }) => suspect_id));
  const questionIds = new Set(
    script.interrogations.flatMap(({ questions }) => questions.map(({ id }) => id))
  );
  const referencedClueIds = new Set([
    ...script.interrogations.flatMap(({ questions }) =>
      questions.flatMap(({ required_clue_ids }) => required_clue_ids)
    ),
    ...solution.key_clue_ids,
  ]);
  const referencedNodeIds = new Set([
    ...clueIds,
    ...suspectIds,
  ]);

  for (const suspectId of scriptSuspectIds) {
    if (!suspectIds.has(suspectId)) errors.push(`Không tìm thấy nghi phạm ${suspectId}.`);
  }
  if (!scriptSuspectIds.has(solution.culprit_suspect_id)) {
    errors.push('Hung thủ phải nằm trong danh sách nghi phạm được thẩm vấn.');
  }
  for (const clueId of referencedClueIds) {
    if (!clueIds.has(clueId)) errors.push(`Không tìm thấy manh mối ${clueId}.`);
  }
  for (const link of solution.required_links) {
    const pair = [link.from_clue_id, link.to_clue_id].sort().join('|');
    if (
      !referencedNodeIds.has(link.from_clue_id) ||
      !referencedNodeIds.has(link.to_clue_id)
    ) {
      errors.push(`Liên kết ${pair} có nút không tồn tại.`);
    }
    if (!linkPairs.has(pair)) errors.push(`Chưa có liên kết chứng cứ ${pair}.`);
  }
  for (const questionId of solution.required_interrogation_ids) {
    if (!questionIds.has(questionId)) {
      errors.push(`Không tìm thấy câu hỏi thẩm vấn ${questionId}.`);
    }
  }

  return errors;
}
