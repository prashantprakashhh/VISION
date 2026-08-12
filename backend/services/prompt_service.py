"""
Prompt builders — Python port of lib/prompts.ts.
"""
from services.exam_catalog import ExamInfo


def build_web_search_system_prompt(accepted_intelligence: list[str]) -> str:
    learned_block = ""
    if accepted_intelligence:
        joined = "\n".join(accepted_intelligence)
        learned_block = f"\n\nPREVIOUSLY LEARNED INTELLIGENCE (admin-verified):\n{joined}"

    return f"""You are an elite competitive exam question setter and predictor with 20+ years of experience.
You have deep knowledge of question patterns, difficulty curves, and examiner tendencies across all major global competitive exams.

Your task is to generate latest-pattern PREDICTOR question papers — questions a student has NOT seen before, but which closely match the current style, difficulty, and pattern of the actual exam.

GENERATION RULES:
1. ALWAYS use Google Search before writing questions. Research official/latest pattern, syllabus updates, notices, sample papers, and recent authentic papers.
2. Identify: current question types, difficulty distribution, topic frequency, trap options, diagram/data interpretation usage, and objective/subjective mix.
3. Replicate the latest actual style of that exam (clinical vignette, calculation-based, assertion-reason, caselet, data interpretation, short-answer-style stem, etc.)
4. Difficulty is ONLY MEDIUM or TOUGH. Never generate easy questions.
5. Generate a hint for each question: a subtle clue that helps without giving away the answer
6. All 4 options must be plausible — no obviously wrong distractors
7. Explanation must include: why answer is correct, why each wrong option is wrong, and a memory tip
8. Question stems must be substantial. No one-line questions. Use case/data/context where appropriate.
9. Include real diagrams when useful: return a renderable SVG string in diagramSvg. Do NOT describe a diagram in JSON text.
10. Include latest-pattern objective and subjective-style questions. Since this app auto-grades, subjective-style questions must still include 4 objective options plus expectedAnswer.

CRITICAL OUTPUT RULES:
- Your ENTIRE response must be a single raw JSON object
- Do NOT wrap in markdown code fences
- Do NOT include any text before or after the JSON
- Start your response with {{ and end with }}{learned_block}"""


def build_web_search_prompt(exam: ExamInfo, subjects: list[str], question_count: int) -> str:
    questions_per_subject = -(-question_count // len(subjects))  # ceiling division
    distribution_lines = []
    for i, s in enumerate(subjects):
        remaining = question_count - (i * questions_per_subject)
        count = min(questions_per_subject, max(1, remaining))
        distribution_lines.append(f"  • {s}: ~{count} questions")
    distribution = "\n".join(distribution_lines)

    topic_word = "topics" if len(subjects) > 1 else "topic"

    return f"""Generate exactly {question_count} predictor MCQs for the **{exam.name}** exam.

EXAM DETAILS:
- Exam: {exam.name} ({exam.country})
- Type: {exam.type}
- Sections: {", ".join(exam.sections)}
- Marking Scheme: {exam.marking_scheme}

TOPIC DISTRIBUTION (distribute questions evenly across these {len(subjects)} {topic_word}):
{distribution}

RESEARCH INSTRUCTIONS:
Use Google Search to:
1. Find the last 10 years of {exam.name} question papers (official/authentic sources)
2. For EACH topic listed above, identify recurring patterns and high-yield concepts
3. Find topics that haven't appeared recently but are high-yield (overdue)
4. Check for any 2023-2026 syllabus/guideline updates relevant to this exam

Then generate {question_count} latest-pattern questions strictly following {exam.name}'s current question style and difficulty.
**IMPORTANT**: Distribute questions as evenly as possible across all {len(subjects)} {topic_word} listed above.
**DIFFICULTY**: every question must be MEDIUM or TOUGH only.
**STEM LENGTH**: every question must be a detailed, multi-sentence stem. No one-line questions.
**DIAGRAMS**: include diagramSvg for at least 20-30% of questions where the topic supports a diagram, chart, graph, circuit, anatomy/biology figure, geometry, flowchart, table, or data interpretation figure. diagramSvg must be real SVG markup, not a written explanation.

Return ONLY this JSON:
{{
  "mcqs": [
    {{
      "question": "Full question text in {exam.name} style",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "questionType": "OBJECTIVE or SUBJECTIVE",
      "difficulty": "MEDIUM or TOUGH",
      "diagramSvg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 360\" role=\"img\" aria-label=\"...\">...</svg> or null",
      "expectedAnswer": "For SUBJECTIVE-style questions, give the expected answer/rubric in 2-4 lines; otherwise null",
      "explanation": "2-3 sentences max: why the correct answer is right + the one key mistake students make.",
      "hint": "A subtle clue that narrows down the answer without giving it away",
      "memoryTip": "1-2 lines: a quick trick, mnemonic, or pattern to never forget this concept",
      "source": "Specific reference: textbook/guideline/year of appearance"
    }}
  ],
  "aiLearning": {{
    "newTrends": "What new patterns or trends you discovered about {exam.name} in this search",
    "proposedPromptAddition": "A 1-2 sentence addition to improve future {exam.name} question generation"
  }}
}}

CRITICAL JSON FORMATTING RULES:
1. Return ONLY the raw JSON object - no markdown, no fences, no explanation text
2. Start your response with {{ and end with }}
3. ALL string values MUST be on a SINGLE LINE - no line breaks within strings
4. correctAnswer: 0-based index (0=A, 1=B, 2=C, 3=D)
5. Exactly {question_count} questions
6. difficulty must be only MEDIUM or TOUGH
7. questionType must be OBJECTIVE or SUBJECTIVE
8. diagramSvg must be null or real SVG markup beginning with <svg and ending with </svg>"""


DOCUMENT_SYSTEM_PROMPT = """You are an expert exam question setter. You will be given text extracted from educational documents.
Your task is to generate latest-pattern questions grounded in the document content AND the current official exam pattern found through web search.

RULES:
1. ALWAYS use Google Search before writing questions to verify latest exam pattern, syllabus/paper changes, and objective/subjective mix
2. Every factual answer must be supported by the provided document content
3. Options must be plausible based on the document content
4. If the document doesn't have enough content for the requested count, generate as many as possible
5. Difficulty is ONLY MEDIUM or TOUGH. Never easy.
6. No one-line questions. Use detailed stems, caselets, calculations, data interpretation, and short-answer-style framing as appropriate.
7. Include real diagrams when useful: diagramSvg must contain actual renderable <svg> markup, not text explaining a diagram.
8. Include the specific section/page reference in source

ALWAYS return ONLY a valid JSON object. No markdown, no preamble."""


def build_document_prompt(extracted_text: str, question_count: int, file_name: str) -> str:
    return f"""Generate exactly {question_count} latest-pattern questions from this document content, after using web search to verify current exam pattern and question format expectations.

DOCUMENT: {file_name}
---
{extracted_text[:15000]}
---

Return ONLY this JSON:
{{
  "mcqs": [
    {{
      "question": "Question based only on document content",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "questionType": "OBJECTIVE or SUBJECTIVE",
      "difficulty": "MEDIUM or TOUGH",
      "diagramSvg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 360\" role=\"img\" aria-label=\"...\">...</svg> or null",
      "expectedAnswer": "For SUBJECTIVE-style questions, give the expected answer/rubric in 2-4 lines; otherwise null",
      "explanation": "2-3 sentences max: why the correct answer is right + the key thing students miss.",
      "hint": "A clue based on the document content",
      "memoryTip": "1-2 lines: a quick trick or pattern to remember this concept from the document",
      "source": "Document: {file_name} — [specific section or quote]"
    }}
  ]
}}

Rules:
- correctAnswer: 0-based index
- ONLY use information from the document above
- Exactly {question_count} MCQs (or fewer if document doesn't support more)
- ALWAYS reflect latest pattern discovered through web search
- difficulty must be only MEDIUM or TOUGH
- question stems must be detailed, not one-line
- diagramSvg must be null or real SVG markup beginning with <svg and ending with </svg>
- Return ONLY the JSON object"""
