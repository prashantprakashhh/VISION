/**
 * VISION core ontology: board-independent concept families (a SKOS concept scheme).
 *
 * Every board topic is classified into at most one family. Families give the graph its
 * backbone: vertical progression (same family, lower class → higher class), horizontal
 * prerequisites (family DAG below) and cross-board alignment (same family, same class).
 */
export type Domain =
  | "math"
  | "physics"
  | "chemistry"
  | "biology"
  | "social"
  | "economics"
  | "accounts"
  | "commerce"
  | "cs"
  | "english";

export interface ConceptFamily {
  id: string;
  label: string;
  domain: Domain;
  /** Case-insensitive patterns matched against the topic label. Order of families matters: first match wins. */
  match: RegExp[];
  /** Families whose mastery is assumed by this one (horizontal prerequisites). */
  requires?: string[];
}

export const SUBJECT_DOMAINS: Record<string, Domain[]> = {
  Mathematics: ["math"],
  Physics: ["physics"],
  Chemistry: ["chemistry"],
  Biology: ["biology"],
  // Junior ICSE Science also carries earth-science units, so social geography is a final fallback.
  Science: ["physics", "chemistry", "biology", "social"],
  EVS: ["biology", "social", "chemistry", "physics"],
  "The World Around Us": ["biology", "social"],
  "Social Science": ["social"],
  "Social Studies": ["social"],
  "History & Civics": ["social"],
  Geography: ["social"],
  Economics: ["economics"],
  Accountancy: ["accounts"],
  Accounts: ["accounts"],
  Commerce: ["commerce"],
  "Computer Science": ["cs"],
  "Computer Applications": ["cs"],
  English: ["english"],
};

const f = (id: string, label: string, domain: Domain, match: RegExp[], requires?: string[]): ConceptFamily => ({ id, label, domain, match, requires });

export const CONCEPT_FAMILIES: ConceptFamily[] = [
  // Mathematics
  f("math.trigonometry", "Trigonometry", "math", [/trigonometr/i, /heights and distances/i], ["math.triangles"]),
  f("math.integers", "Integers", "math", [/integer/i, /other side of zero/i]),
  f("math.fractions-decimals", "Fractions and Decimals", "math", [/fraction/i, /decimal/i, /halves/i], ["math.arithmetic"]),
  f("math.factors-primes", "Factors, Multiples and Primes", "math", [/factors and multiples/i, /prime/i, /hcf|lcm/i, /playing with numbers/i, /number play/i], ["math.arithmetic"]),
  f("math.arithmetic", "Arithmetic Operations", "math", [/addition/i, /subtraction/i, /multiplication/i, /division/i, /counting in groups/i], ["math.number-system"]),
  f("math.number-system", "Number System", "math", [/numbers? (from|up to|system)/i, /place value/i, /large numbers/i, /real numbers/i, /rational/i, /estimation/i, /number systems?/i]),
  f("math.ratio-proportion", "Ratio and Proportion", "math", [/ratio and proportion/i, /unitary/i, /proportion/i, /variation/i], ["math.fractions-decimals"]),
  f("math.commercial", "Percentage and Commercial Mathematics", "math", [/percent/i, /profit/i, /interest/i, /discount/i, /goods and services tax/i, /banking/i, /shares and dividends/i, /comparing quantities/i, /^money$/i], ["math.ratio-proportion"]),
  f("math.exponents", "Exponents, Powers and Logarithms", "math", [/exponent/i, /indices/i, /logarithm/i, /square roots/i, /cube roots/i], ["math.arithmetic"]),
  f("math.algebraic-expressions", "Algebraic Expressions and Polynomials", "math", [/algebra(ic)? expressions?/i, /introduction to algebra/i, /identities/i, /expansions/i, /polynomial/i, /factorisation/i, /remainder and factor/i], ["math.integers"]),
  f("math.linear-equations", "Linear Equations and Inequalities", "math", [/linear equations?/i, /simple (linear )?equations/i, /simultaneous/i, /linear inequ/i], ["math.algebraic-expressions"]),
  f("math.complex-numbers", "Complex Numbers", "math", [/complex numbers/i], ["math.quadratic"]),
  f("math.quadratic", "Quadratic Equations", "math", [/quadratic/i], ["math.linear-equations"]),
  f("math.sequences", "Patterns, Sequences and Progressions", "math", [/progression/i, /sequences?/i, /series/i, /patterns/i]),
  f("math.sets-functions", "Sets, Relations and Functions", "math", [/\bsets?\b/i, /set concepts/i, /relations/i, /functions/i, /mathematical induction/i]),
  f("math.mensuration", "Measurement and Mensuration", "math", [/perimeter/i, /\barea/i, /volume/i, /mensuration/i, /heron/i, /surface area/i, /measurement/i, /capacity/i], ["math.geometry-basics"]),
  f("math.circles", "Circles", "math", [/circle/i], ["math.triangles"]),
  f("math.triangles", "Triangles and Polygons", "math", [/triangle/i, /quadrilateral/i, /congruen/i, /similarity/i, /pythagoras/i, /mid-point theorem/i, /rectilinear/i, /polygon/i, /loci/i, /understanding shapes/i], ["math.geometry-basics"]),
  f("math.geometry-basics", "Geometry Foundations", "math", [/shapes/i, /lines and angles/i, /^angles$/i, /basic geometrical/i, /euclid/i, /symmetry/i, /constructions/i, /visualising/i, /geometry: lines/i]),
  f("math.coordinate-geometry", "Coordinate Geometry", "math", [/co-?ordinate/i, /straight lines/i, /equation of a line/i, /section and mid-point/i, /graphs/i, /conic/i, /^reflection$/i, /three.dimensional/i], ["math.linear-equations"]),
  f("math.combinatorics", "Permutations, Combinations and Binomial Theorem", "math", [/permutation/i, /binomial/i]),
  f("math.matrices", "Matrices and Determinants", "math", [/matri/i, /determinant/i], ["math.linear-equations"]),
  f("math.vectors", "Vectors", "math", [/vector/i], ["math.coordinate-geometry"]),
  f("math.differential-calculus", "Limits, Continuity and Derivatives", "math", [/limits/i, /derivative/i, /continuity/i, /calculus in commerce/i], ["math.sets-functions", "math.trigonometry"]),
  f("math.integral-calculus", "Integrals and Differential Equations", "math", [/integral/i, /differential equations/i], ["math.differential-calculus"]),
  f("math.linear-programming", "Linear Programming", "math", [/linear programming/i], ["math.linear-equations"]),
  f("math.statistics", "Data Handling and Statistics", "math", [/data handling/i, /statistic/i, /central tendency/i, /graphical representation/i, /regression/i]),
  f("math.probability", "Probability", "math", [/probability/i], ["math.statistics", "math.fractions-decimals"]),
  f("math.time", "Time and Calendar", "math", [/^time/i]),

  // Physics
  f("physics.heat", "Heat and Thermodynamics", "physics", [/heat/i, /thermal/i, /thermodynamics/i, /temperature/i, /kinetic theory/i, /calorimetry/i], ["physics.work-energy"]),
  f("physics.measurement", "Units and Measurement", "physics", [/measurement/i, /units/i, /physical quantities/i]),
  f("physics.kinematics", "Motion and Kinematics", "physics", [/motion in/i, /^motion$/i, /motion and time/i, /length and motion/i], ["physics.measurement"]),
  f("physics.force-laws", "Force and Laws of Motion", "physics", [/laws of motion/i, /^force$/i, /friction/i, /force and laws/i], ["physics.kinematics"]),
  f("physics.pressure-fluids", "Pressure, Fluids and Properties of Matter", "physics", [/pressure/i, /fluids/i, /^matter$/i, /upthrust/i, /properties of solids/i, /bulk matter/i], ["physics.force-laws"]),
  f("physics.rotational", "Rotational Motion", "physics", [/rotational/i, /system of particles/i, /rigid body/i], ["physics.force-laws"]),
  f("physics.gravitation", "Gravitation", "physics", [/gravitation/i], ["physics.force-laws"]),
  f("physics.work-energy", "Work, Energy, Power and Machines", "physics", [/work/i, /^energy$/i, /machines/i], ["physics.force-laws"]),
  f("physics.modern", "Modern Physics", "physics", [/radioactiv/i, /nuclei/i, /^atoms$/i, /dual nature/i, /semiconductor/i, /electromagnetic waves/i], ["physics.optics", "physics.magnetism"]),
  f("physics.waves-sound", "Oscillations, Waves and Sound", "physics", [/sound/i, /waves$/i, /oscillation/i], ["physics.kinematics"]),
  f("physics.optics", "Light and Optics", "physics", [/light/i, /optic/i, /refraction/i, /reflection of/i, /lens/i, /spectrum/i, /human eye/i]),
  f("physics.electricity", "Electricity and Electrostatics", "physics", [/electricity/i, /electric current/i, /current electricity/i, /household circuits/i, /charges and fields/i, /electrostatic/i]),
  f("physics.magnetism", "Magnetism and Electromagnetism", "physics", [/magnet/i, /electromagnetism/i, /electromagnetic induction/i, /alternating current/i], ["physics.electricity"]),
  f("physics.universe", "Earth and Universe", "physics", [/beyond earth/i, /natural phenomena/i]),

  // Chemistry
  f("chemistry.metals", "Metals, Non-metals and Metallurgy", "chemistry", [/metal/i]),
  f("chemistry.mixtures", "Elements, Compounds and Separation", "chemistry", [/separation/i, /mixtures/i, /elements, compounds/i, /is matter around us pure/i], ["chemistry.matter"]),
  f("chemistry.matter", "Matter and Materials", "chemistry", [/matter/i, /materials/i, /states of water/i, /introduction to chemistry/i]),
  f("chemistry.atomic-structure", "Atomic Structure", "chemistry", [/atomic structure/i, /structure of (the )?atom/i, /atoms and molecules/i], ["chemistry.mixtures"]),
  f("chemistry.chemical-language", "Chemical Language and Mole Concept", "chemistry", [/language of chemistry/i, /mole concept/i, /basic concepts of chemistry/i, /symbols and formulae/i], ["chemistry.atomic-structure"]),
  f("chemistry.periodicity", "Periodic Table and Periodicity", "chemistry", [/periodic/i, /classification of elements/i, /block elements/i], ["chemistry.atomic-structure"]),
  f("chemistry.bonding", "Chemical Bonding and Coordination", "chemistry", [/bonding/i, /coordination compounds/i], ["chemistry.periodicity"]),
  f("chemistry.reactions", "Chemical Reactions and Kinetics", "chemistry", [/chemical (reactions|changes)/i, /physical and chemical changes/i, /redox/i, /kinetics/i, /equilibrium/i, /chemical effects/i], ["chemistry.chemical-language"]),
  f("chemistry.thermodynamics", "Chemical Thermodynamics", "chemistry", [/thermodynamics/i], ["chemistry.reactions"]),
  f("chemistry.analytical", "Analytical and Inorganic Compound Study", "chemistry", [/analytical/i, /study of compounds/i], ["chemistry.acids-bases"]),
  f("chemistry.acids-bases", "Acids, Bases and Salts", "chemistry", [/acid/i, /bases/i], ["chemistry.reactions"]),
  f("chemistry.electrochemistry", "Electrolysis and Electrochemistry", "chemistry", [/electrolysis/i, /electrochemistry/i], ["chemistry.reactions"]),
  f("chemistry.organic", "Carbon and Organic Chemistry", "chemistry", [/carbon/i, /organic/i, /hydrocarbon/i, /halo/i, /alcohol/i, /aldehyde/i, /amines/i, /polymers/i, /coal and petroleum/i, /combustion/i], ["chemistry.bonding"]),
  f("chemistry.solutions", "Water, Hydrogen and Solutions", "chemistry", [/water/i, /solutions/i, /hydrogen$/i, /first element/i], ["chemistry.matter"]),
  f("chemistry.gases-atmosphere", "Air, Gases and the Atmosphere", "chemistry", [/air/i, /gas laws/i, /atmospher/i, /pollution/i]),
  f("chemistry.biomolecules", "Biomolecules", "chemistry", [/biomolecules/i], ["chemistry.organic"]),

  // Biology
  f("biology.body", "The Human Body", "biology", [/my body/i, /our body/i, /human body/i, /senses/i, /teeth/i]),
  f("biology.cell", "Cell and Tissues", "biology", [/\bcell\b/i, /tissue/i, /fundamental unit/i, /biomolecules/i, /structural organisation/i]),
  f("biology.plant-structure", "Plant Structure", "biology", [/parts of a plant/i, /the leaf/i, /the flower/i, /seeds/i, /morphology/i, /anatomy of flowering/i, /plants and their uses/i, /food factories/i], ["biology.diversity"]),
  f("biology.plant-physiology", "Plant Physiology", "biology", [/photosynthesis/i, /transpiration/i, /absorption by roots/i, /transportation in plants/i, /plant growth/i, /respiration in plants/i, /nutrition in plants/i, /chemical coordination in plants/i], ["biology.cell", "biology.plant-structure"]),
  f("biology.agriculture", "Crops and Food Production", "biology", [/crop/i, /food resources/i, /food production/i, /preservation/i]),
  f("biology.nutrition", "Nutrition and Digestion", "biology", [/nutrition/i, /digest/i, /food/i, /eating/i], ["biology.body"]),
  f("biology.transport-respiration", "Respiration and Circulation", "biology", [/respirat/i, /breathing/i, /circulat/i, /body fluids/i, /transportation in animals/i, /life processes/i], ["biology.nutrition"]),
  f("biology.excretion", "Excretion and Homeostasis", "biology", [/excret/i, /^skin$/i], ["biology.transport-respiration"]),
  f("biology.control", "Control and Coordination", "biology", [/nervous/i, /neural/i, /control and coordination/i, /endocrine/i, /chemical coordination/i, /sense organs/i, /adolescence/i, /locomotion/i], ["biology.cell"]),
  f("biology.reproduction", "Reproduction", "biology", [/reproduc/i, /pollination/i, /germination/i], ["biology.cell"]),
  f("biology.genetics", "Heredity, Genetics and Evolution", "biology", [/heredity/i, /genetics/i, /inheritance/i, /evolution/i], ["biology.reproduction"]),
  f("biology.health", "Health, Disease and Microbes", "biology", [/health/i, /disease/i, /hygiene/i, /microbe/i, /microorganism/i, /bacteria/i, /first aid/i, /safety and good habits/i]),
  f("biology.biotechnology", "Biotechnology", "biology", [/biotechnology/i], ["biology.genetics"]),
  f("biology.ecology", "Ecology and Environment", "biology", [/ecosystem/i, /environment/i, /ecolog/i, /population/i, /biodiversity/i, /conservation/i, /forest/i, /habitat/i, /adaptation/i, /wastewater/i, /waste/i, /pollution/i], ["biology.diversity"]),
  f("biology.diversity", "Diversity and Classification of Life", "biology", [/living/i, /diversity/i, /classification/i, /kingdom/i, /creatures/i, /animals? (around|and their|homes)/i, /plants around/i]),

  // Social science
  f("social.maps", "Maps, Globe and Location", "social", [/map/i, /globe/i, /latitude/i, /locating places/i, /directions/i, /geographic grid/i, /representation of geographical/i, /size and location/i, /location, extent/i]),
  f("social.earth", "Earth and Landforms", "social", [/landform/i, /earth/i, /rocks/i, /volcano/i, /earthquake/i, /weathering/i, /denudation/i, /physical features/i, /oceans and continents/i, /natural disasters/i, /rotation and revolution/i], ["social.maps"]),
  f("social.climate", "Weather and Climate", "social", [/climate/i, /weather/i, /^air$/i, /atmosphere/i, /humidity/i, /seasons/i], ["social.earth"]),
  f("social.water", "Water Bodies and Drainage", "social", [/water/i, /drainage/i, /hydrosphere/i], ["social.earth"]),
  f("social.ancient-history", "Ancient India", "social", [/harappan/i, /river valley/i, /vedic/i, /jainism/i, /mauryan/i, /gupta/i, /sangam/i, /cultural roots/i, /timeline and sources/i]),
  f("social.medieval-history", "Medieval India and the World", "social", [/medieval/i, /sultan/i, /mughal/i, /cholas/i, /bhakti/i, /composite culture/i, /kings and kingdoms/i], ["social.ancient-history"]),
  f("social.modern-world", "Modern World History", "social", [/renaissance/i, /reformation/i, /industrial revolution/i, /french revolution/i, /russian revolution/i, /nazism/i, /world war/i, /dictatorships/i, /nationalism in europe/i, /global world/i, /industrialisation/i, /print culture/i]),
  f("social.national-movement", "Indian National Movement", "social", [/national movement/i, /nationalism in india/i, /1857/i, /nationalists/i, /gandhi/i, /quit india/i, /\bina\b/i, /partition/i, /trade to territory/i, /colonialism/i, /british power/i, /growth of nationalism/i], ["social.medieval-history", "social.modern-world"]),
  f("social.civics", "Constitution, Democracy and Governance", "social", [/constitution/i, /democra/i, /rights/i, /duties/i, /parliament/i, /judiciary/i, /court/i, /president/i, /prime minister/i, /government/i, /election/i, /elector/i, /federalism/i, /power sharing/i, /political parties/i, /secularism/i, /directive/i, /institutions/i, /united nations/i, /non-aligned/i, /gender, religion/i, /equality/i]),
  f("social.resources", "Natural Resources", "social", [/resources/i, /treasures/i, /minerals/i, /vegetation/i, /soil/i, /forests/i, /natural regions/i, /fuels/i, /^environment$/i, /^pollution$/i]),
  f("social.economic-geography", "Agriculture, Industry and Transport", "social", [/agricultur/i, /industr/i, /manufactur/i, /economic activities/i, /transport/i, /lifelines/i, /waste management/i], ["social.resources"]),
  f("social.population", "Population and Settlement", "social", [/population/i, /migration/i, /urbanis/i, /houses and shelter/i]),
  f("social.community", "Family, Community and Culture", "social", [/family/i, /community/i, /neighbourhood/i, /festival/i, /unity in diversity/i, /clothes/i, /tribal/i]),
  f("social.economy", "Economy and Development", "social", [/economy/i, /development/i, /poverty/i, /food security/i, /money and credit/i, /sectors/i, /globalisation/i, /consumer/i, /markets/i, /value of work/i, /people as resource/i, /village palampur/i]),

  // Economics
  f("economics.statistics", "Statistics for Economics", "economics", [/statistic/i, /data/i, /central tendency/i, /dispersion/i, /correlation/i, /index numbers/i]),
  f("economics.micro", "Microeconomics", "economics", [/micro/i, /consumer behaviour/i, /demand/i, /supply/i, /production/i, /costs/i, /firm/i, /market/i, /basic concepts of economics/i]),
  f("economics.macro", "Macroeconomics", "economics", [/national income/i, /money and banking/i, /income and employment/i, /budget/i, /balance of payments/i], ["economics.micro"]),
  f("economics.indian-economy", "Indian Economic Development", "economics", [/indian economy/i, /liberalisation/i, /human capital/i, /rural/i, /employment/i, /sustainable/i, /comparative development/i], ["economics.macro"]),

  // Accounts and commerce
  f("accounts.foundations", "Accounting Foundations", "accounts", [/introduction to accounting/i, /theory base/i, /basic accounting/i, /recording/i, /journal/i, /subsidiary/i, /bank reconciliation/i, /trial balance/i, /depreciation/i]),
  f("accounts.statements", "Financial Statements and Analysis", "accounts", [/financial statements/i, /ratio/i, /cash flow/i], ["accounts.foundations"]),
  f("accounts.partnership", "Partnership Accounts", "accounts", [/partner/i], ["accounts.statements"]),
  f("accounts.company", "Company Accounts", "accounts", [/share/i, /debenture/i], ["accounts.partnership"]),
  f("commerce.business", "Business Studies", "commerce", [/.*/]),

  // Computer science
  f("cs.oop", "Object-Oriented Programming", "cs", [/object/i, /class/i, /constructor/i, /encapsulation/i, /inheritance/i, /wrapper/i], ["cs.programming"]),
  f("cs.data-structures", "Data Structures and Algorithms", "cs", [/array/i, /string/i, /lists/i, /tuples/i, /stack/i, /queue/i, /linked/i, /recursion/i, /sorting/i, /searching/i, /algorithm/i, /complexity/i], ["cs.programming"]),
  f("cs.programming", "Programming Fundamentals", "cs", [/python/i, /java/i, /flow of control/i, /values and data types/i, /problem solving/i, /methods/i, /functions/i, /nested loops/i]),
  f("cs.systems", "Computer Systems and Logic", "cs", [/computer systems/i, /hardware/i, /logic/i, /boolean/i, /number systems/i]),
  f("cs.data-networks", "Data, Databases and Networks", "cs", [/database/i, /query language/i, /network/i, /data communication/i, /understanding data/i, /file handling/i], ["cs.programming"]),
  f("cs.ethics", "Computing, Society and Ethics", "cs", [/ethics/i, /societal/i, /security/i, /trends/i]),

  // English
  f("english.grammar", "Grammar and Usage", "english", [/grammar/i, /noun/i, /verb/i, /tense/i, /adjective/i, /describing words/i, /adverb/i, /preposition/i, /conjunction/i, /articles/i, /voice/i, /speech$/i, /modal/i, /determiner/i, /subject-verb/i, /clauses/i, /transformation/i, /naming words/i, /action words/i, /sentence/i, /alphabet/i]),
  f("english.reading", "Reading and Literature", "english", [/comprehension/i, /reading/i, /rhymes/i, /poems/i]),
  f("english.writing", "Writing Skills", "english", [/writing/i, /letter/i, /notice/i, /paragraph/i, /story/i, /composition/i, /diary/i, /article/i, /report/i, /debate/i, /poster/i, /invitation/i, /note making/i, /proposal/i, /email/i], ["english.grammar"]),
];

export const FAMILY_BY_ID = new Map(CONCEPT_FAMILIES.map((family) => [family.id, family]));

/** Classify a topic into a family, constrained to the domains its subject can belong to. */
export function classifyTopic(subject: string, topic: string): ConceptFamily | null {
  const domains = SUBJECT_DOMAINS[subject];
  if (!domains) return null;
  for (const domain of domains) {
    const hit = CONCEPT_FAMILIES.find((family) => family.domain === domain && family.match.some((pattern) => pattern.test(topic)));
    if (hit) return hit;
  }
  return null;
}
