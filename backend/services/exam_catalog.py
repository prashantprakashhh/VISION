"""
Exam catalog — Python port of lib/exam-catalog.ts.
Single source of truth for all supported exams.
"""
from dataclasses import dataclass, field
from typing import ClassVar


@dataclass(frozen=True)
class ExamInfo:
    id: str
    name: str
    country: str
    type: str
    default_duration_minutes: int
    default_questions: int
    sections: list[str]
    marking_scheme: str


EXAM_CATALOG: dict[str, ExamInfo] = {
    "NEET_PG": ExamInfo("NEET_PG", "NEET PG", "India", "Medical PG Entrance", 210, 200,
        ["Pre-Clinical", "Para-Clinical", "Clinical"], "+4 correct, -1 wrong"),
    "NEET_UG": ExamInfo("NEET_UG", "NEET UG", "India", "Medical UG Entrance", 200, 180,
        ["Physics", "Chemistry", "Biology"], "+4 correct, -1 wrong"),
    "JEE_ADVANCED": ExamInfo("JEE_ADVANCED", "JEE Advanced", "India", "Engineering Entrance", 180, 54,
        ["Physics", "Chemistry", "Mathematics"], "Variable (MCQ, Integer, Matrix)"),
    "JEE_MAINS": ExamInfo("JEE_MAINS", "JEE Mains", "India", "Engineering Entrance", 180, 90,
        ["Physics", "Chemistry", "Mathematics"], "+4 correct, -1 wrong (MCQ), +4 no negative (integer)"),
    "GATE": ExamInfo("GATE", "GATE", "India", "Engineering/Science PG Entrance", 180, 65,
        ["General Aptitude", "Core Subject"], "+1/+2 correct, -1/3 or -2/3 wrong"),
    "CAT": ExamInfo("CAT", "CAT", "India", "MBA Entrance", 120, 66,
        ["VARC", "DILR", "Quantitative Aptitude"], "+3 correct, -1 wrong"),
    "UPSC_CSE": ExamInfo("UPSC_CSE", "UPSC CSE Prelims", "India", "Civil Services", 120, 100,
        ["General Studies", "CSAT"], "+2 correct, -0.66 wrong"),
    "GRE": ExamInfo("GRE", "GRE General", "USA", "Graduate Admissions", 138, 82,
        ["Verbal Reasoning", "Quantitative Reasoning", "Analytical Writing"], "No negative marking"),
    "GMAT": ExamInfo("GMAT", "GMAT Focus Edition", "USA", "Business School Admissions", 135, 64,
        ["Quantitative Reasoning", "Verbal Reasoning", "Data Insights"], "Adaptive, no negative marking"),
    "SAT": ExamInfo("SAT", "SAT", "USA", "College Admissions", 154, 98,
        ["Reading & Writing", "Math"], "No negative marking"),
    "USMLE_STEP1": ExamInfo("USMLE_STEP1", "USMLE Step 1", "USA", "Medical Licensing", 480, 280,
        ["Basic Sciences", "Clinical Sciences"], "No negative marking"),
    "IELTS": ExamInfo("IELTS", "IELTS Academic", "International", "English Proficiency", 60, 40,
        ["Listening", "Reading", "Writing", "Speaking"], "Band 0-9 scale"),
    "TOEFL": ExamInfo("TOEFL", "TOEFL iBT", "USA", "English Proficiency", 120, 46,
        ["Reading", "Listening", "Speaking", "Writing"], "Score 0-120"),
    "CUSTOM": ExamInfo("CUSTOM", "Custom Exam", "Any", "Custom", 60, 20,
        ["General"], "Custom"),
}

EXAM_LIST = list(EXAM_CATALOG.values())
