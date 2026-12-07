import { BOARDS, SYLLABUS, schoolExamId } from "@/lib/curriculum";

/** Subjects / topic areas per exam — used to populate the subject picker on the teacher create page */
export const EXAM_SUBJECTS: Record<string, string[]> = {
  NEET_PG: [
    "Anatomy", "Physiology", "Biochemistry",
    "Pathology", "Pharmacology", "Microbiology",
    "Forensic Medicine & Toxicology", "Community Medicine",
    "Medicine", "Surgery", "Obstetrics & Gynecology",
    "Pediatrics", "Orthopedics", "Ophthalmology",
    "ENT", "Dermatology & Venereology", "Psychiatry",
    "Radiology", "Anesthesia",
  ],

  NEET_UG: [
    // Physics
    "Physics — Mechanics", "Physics — Thermodynamics",
    "Physics — Electrostatics & Magnetism", "Physics — Optics & Modern Physics",
    "Physics — Waves & Oscillations",
    // Chemistry
    "Chemistry — Physical Chemistry", "Chemistry — Organic Chemistry",
    "Chemistry — Inorganic Chemistry",
    // Biology
    "Biology — Cell Biology & Genetics", "Biology — Plant Physiology",
    "Biology — Animal Physiology", "Biology — Ecology & Environment",
    "Biology — Human Reproduction & Development",
  ],

  JEE_ADVANCED: [
    "Physics — Mechanics & Gravitation", "Physics — Electrostatics & Current Electricity",
    "Physics — Magnetism & EMI", "Physics — Optics", "Physics — Modern Physics",
    "Physics — Thermodynamics & KTG", "Physics — Waves & SHM",
    "Chemistry — Physical Chemistry", "Chemistry — Organic Chemistry",
    "Chemistry — Inorganic Chemistry", "Chemistry — Electrochemistry",
    "Mathematics — Algebra", "Mathematics — Calculus",
    "Mathematics — Coordinate Geometry", "Mathematics — Vectors & 3D",
    "Mathematics — Probability & Statistics",
  ],

  JEE_MAINS: [
    "Physics — Mechanics", "Physics — Electricity & Magnetism",
    "Physics — Optics & Modern Physics", "Physics — Thermodynamics",
    "Physics — Waves",
    "Chemistry — Physical Chemistry", "Chemistry — Organic Chemistry",
    "Chemistry — Inorganic Chemistry",
    "Mathematics — Algebra & Equations", "Mathematics — Calculus",
    "Mathematics — Coordinate Geometry", "Mathematics — Trigonometry",
    "Mathematics — Probability",
  ],

  GATE: [
    // CS/IT (most popular)
    "Data Structures & Algorithms", "Database Management Systems",
    "Operating Systems", "Computer Networks", "Theory of Computation",
    "Compiler Design", "Digital Logic & Computer Organization",
    "Software Engineering", "Engineering Mathematics",
    // EE
    "Circuits & Signals", "Control Systems", "Power Systems",
    "Electrical Machines", "Electromagnetic Theory",
    // ME
    "Engineering Mechanics", "Fluid Mechanics", "Thermodynamics",
    "Manufacturing Engineering", "Materials Science",
    // General
    "General Aptitude — Verbal", "General Aptitude — Numerical",
  ],

  CAT: [
    "Reading Comprehension", "Verbal Ability & Para-Jumbles",
    "Data Interpretation", "Logical Reasoning",
    "Quantitative Aptitude — Arithmetic", "Quantitative Aptitude — Algebra",
    "Quantitative Aptitude — Geometry", "Quantitative Aptitude — Number Systems",
    "Quantitative Aptitude — Modern Math",
  ],

  UPSC_CSE: [
    "Indian History — Ancient & Medieval", "Indian History — Modern & Freedom Struggle",
    "Indian Geography", "World Geography",
    "Indian Polity & Constitution", "Governance & Social Justice",
    "Indian Economy", "International Relations",
    "Environment & Ecology", "Science & Technology",
    "Ethics, Integrity & Aptitude", "Current Affairs",
    "Art & Culture",
  ],

  GRE: [
    "Verbal — Reading Comprehension", "Verbal — Text Completion",
    "Verbal — Sentence Equivalence",
    "Quantitative — Arithmetic & Number Properties",
    "Quantitative — Algebra", "Quantitative — Geometry",
    "Quantitative — Data Analysis",
    "Analytical Writing — Issue Essay", "Analytical Writing — Argument Essay",
  ],

  GMAT: [
    "Quantitative — Problem Solving", "Quantitative — Data Sufficiency",
    "Verbal — Critical Reasoning", "Verbal — Reading Comprehension",
    "Verbal — Sentence Correction",
    "Data Insights — Data Sufficiency", "Data Insights — Multi-Source Reasoning",
    "Data Insights — Table Analysis", "Data Insights — Graphics Interpretation",
  ],

  SAT: [
    "Math — Algebra & Linear Equations", "Math — Advanced Math & Functions",
    "Math — Problem Solving & Data Analysis", "Math — Geometry & Trigonometry",
    "Reading & Writing — Craft and Structure",
    "Reading & Writing — Information & Ideas",
    "Reading & Writing — Standard English Conventions",
    "Reading & Writing — Expression of Ideas",
  ],

  USMLE_STEP1: [
    "Anatomy", "Physiology", "Biochemistry & Molecular Biology",
    "Pathology — General", "Pathology — Organ Systems",
    "Pharmacology", "Microbiology & Immunology",
    "Behavioral Science & Biostatistics",
    "Genetics", "Embryology",
  ],

  IELTS: [
    "Academic Reading — True/False/NG", "Academic Reading — Matching & Completion",
    "Listening — Multiple Choice & Completion",
    "Writing Task 1 — Graph/Chart/Diagram Description",
    "Writing Task 2 — Opinion & Discussion Essays",
    "Speaking — Part 1 Personal Questions",
    "Speaking — Part 2 Long Turn", "Speaking — Part 3 Discussion",
    "Vocabulary & Grammar for IELTS",
  ],

  TOEFL: [
    "Reading — Academic Passages", "Reading — Inference & Purpose Questions",
    "Listening — Lectures", "Listening — Conversations",
    "Writing — Integrated Task", "Writing — Academic Discussion",
    "Speaking — Independent Response", "Speaking — Integrated Response",
    "Vocabulary in Context",
  ],

  CUSTOM: ["Custom Topic"],
  ...schoolSubjects(),
};

/** "Subject — Topic" labels for every CBSE / ICSE / ISC class, derived from the curriculum tables. */
function schoolSubjects(): Record<string, string[]> {
  const entries: Record<string, string[]> = {};
  for (const board of Object.values(BOARDS)) {
    for (const grade of board.grades) {
      entries[schoolExamId(board.id, grade)] = Object.entries(SYLLABUS[board.id][grade] ?? {}).flatMap(([subject, topics]) => topics.map((topic) => `${subject} — ${topic}`));
    }
  }
  return entries;
}
