export interface ExamInfo {
  id: string;
  name: string;
  country: string;
  type: string;
  defaultDurationMinutes: number;
  defaultQuestions: number;
  sections: string[];
  markingScheme: string;
}

export const EXAM_CATALOG: Record<string, ExamInfo> = {
  NEET_PG: {
    id: "NEET_PG",
    name: "NEET PG",
    country: "India",
    type: "Medical PG Entrance",
    defaultDurationMinutes: 210,
    defaultQuestions: 200,
    sections: ["Pre-Clinical", "Para-Clinical", "Clinical"],
    markingScheme: "+4 correct, -1 wrong",
  },
  NEET_UG: {
    id: "NEET_UG",
    name: "NEET UG",
    country: "India",
    type: "Medical UG Entrance",
    defaultDurationMinutes: 200,
    defaultQuestions: 180,
    sections: ["Physics", "Chemistry", "Biology"],
    markingScheme: "+4 correct, -1 wrong",
  },
  JEE_ADVANCED: {
    id: "JEE_ADVANCED",
    name: "JEE Advanced",
    country: "India",
    type: "Engineering Entrance",
    defaultDurationMinutes: 180,
    defaultQuestions: 54,
    sections: ["Physics", "Chemistry", "Mathematics"],
    markingScheme: "Variable (MCQ, Integer, Matrix)",
  },
  JEE_MAINS: {
    id: "JEE_MAINS",
    name: "JEE Mains",
    country: "India",
    type: "Engineering Entrance",
    defaultDurationMinutes: 180,
    defaultQuestions: 90,
    sections: ["Physics", "Chemistry", "Mathematics"],
    markingScheme: "+4 correct, -1 wrong (MCQ), +4 no negative (integer)",
  },
  GATE: {
    id: "GATE",
    name: "GATE",
    country: "India",
    type: "Engineering/Science PG Entrance",
    defaultDurationMinutes: 180,
    defaultQuestions: 65,
    sections: ["General Aptitude", "Core Subject"],
    markingScheme: "+1/+2 correct, -1/3 or -2/3 wrong",
  },
  CAT: {
    id: "CAT",
    name: "CAT",
    country: "India",
    type: "MBA Entrance",
    defaultDurationMinutes: 120,
    defaultQuestions: 66,
    sections: ["VARC", "DILR", "Quantitative Aptitude"],
    markingScheme: "+3 correct, -1 wrong",
  },
  UPSC_CSE: {
    id: "UPSC_CSE",
    name: "UPSC CSE Prelims",
    country: "India",
    type: "Civil Services",
    defaultDurationMinutes: 120,
    defaultQuestions: 100,
    sections: ["General Studies", "CSAT"],
    markingScheme: "+2 correct, -0.66 wrong",
  },
  GRE: {
    id: "GRE",
    name: "GRE General",
    country: "USA",
    type: "Graduate Admissions",
    defaultDurationMinutes: 138,
    defaultQuestions: 82,
    sections: ["Verbal Reasoning", "Quantitative Reasoning", "Analytical Writing"],
    markingScheme: "No negative marking",
  },
  GMAT: {
    id: "GMAT",
    name: "GMAT Focus Edition",
    country: "USA",
    type: "Business School Admissions",
    defaultDurationMinutes: 135,
    defaultQuestions: 64,
    sections: ["Quantitative Reasoning", "Verbal Reasoning", "Data Insights"],
    markingScheme: "Adaptive, no negative marking",
  },
  SAT: {
    id: "SAT",
    name: "SAT",
    country: "USA",
    type: "College Admissions",
    defaultDurationMinutes: 154,
    defaultQuestions: 98,
    sections: ["Reading & Writing", "Math"],
    markingScheme: "No negative marking",
  },
  USMLE_STEP1: {
    id: "USMLE_STEP1",
    name: "USMLE Step 1",
    country: "USA",
    type: "Medical Licensing",
    defaultDurationMinutes: 480,
    defaultQuestions: 280,
    sections: ["Basic Sciences", "Clinical Sciences"],
    markingScheme: "No negative marking",
  },
  IELTS: {
    id: "IELTS",
    name: "IELTS Academic",
    country: "International",
    type: "English Proficiency",
    defaultDurationMinutes: 60,
    defaultQuestions: 40,
    sections: ["Listening", "Reading", "Writing", "Speaking"],
    markingScheme: "Band 0-9 scale",
  },
  TOEFL: {
    id: "TOEFL",
    name: "TOEFL iBT",
    country: "USA",
    type: "English Proficiency",
    defaultDurationMinutes: 120,
    defaultQuestions: 46,
    sections: ["Reading", "Listening", "Speaking", "Writing"],
    markingScheme: "Score 0-120",
  },
  CUSTOM: {
    id: "CUSTOM",
    name: "Custom Exam",
    country: "Any",
    type: "Custom",
    defaultDurationMinutes: 60,
    defaultQuestions: 20,
    sections: ["General"],
    markingScheme: "Custom",
  },
};

export const EXAM_LIST = Object.values(EXAM_CATALOG);

export const EXAMS_BY_COUNTRY = {
  India: EXAM_LIST.filter((e) => e.country === "India"),
  USA: EXAM_LIST.filter((e) => e.country === "USA"),
  International: EXAM_LIST.filter((e) => e.country === "International"),
  Custom: EXAM_LIST.filter((e) => e.country === "Any"),
};
