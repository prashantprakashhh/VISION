import type { BoardId, Grade } from "./boards";

/**
 * Board → class → subject → topics.
 *
 * Topic labels follow the board's own textbook/syllabus wording so teachers recognise them.
 * Labels must not contain "—": the semantic layer uses it as the subject/topic separator.
 */
export type SubjectTopics = Record<string, string[]>;
export type BoardSyllabus = Partial<Record<Grade, SubjectTopics>>;

const CBSE_ENGLISH_PRIMARY = ["Alphabet and Phonics", "Rhymes and Poems", "Picture Reading", "Naming Words", "Action Words", "Simple Sentences"];

export const SYLLABUS: Record<BoardId, BoardSyllabus> = {
  CBSE: {
    1: {
      Mathematics: ["Shapes and Space", "Numbers from 1 to 9", "Addition", "Subtraction", "Numbers from 10 to 20", "Time", "Measurement", "Numbers from 21 to 50", "Data Handling", "Patterns", "Numbers up to 100", "Money"],
      English: CBSE_ENGLISH_PRIMARY,
      "The World Around Us": ["My Body", "My Family", "Plants Around Us", "Animals Around Us", "Food We Eat", "Clothes We Wear", "Water", "Safety and Good Habits"],
    },
    2: {
      Mathematics: ["Numbers up to 100", "Counting in Groups", "Addition and Subtraction", "Shapes and Patterns", "Measurement of Length and Weight", "Time", "Money", "Multiplication as Repeated Addition", "Data Handling"],
      English: ["Nouns and Pronouns", "Action Words and Tenses", "Describing Words", "Reading Comprehension", "Sentence Formation", "Picture Story Writing"],
      "The World Around Us": ["Seasons and Weather", "Our Neighbourhood", "Means of Transport", "Parts of a Plant", "Animal Homes", "Food and Health", "Sources of Water", "Festivals"],
    },
    3: {
      Mathematics: ["Place Value of 3-digit Numbers", "Addition and Subtraction", "Multiplication", "Division", "Fractions: Halves and Quarters", "Shapes and Designs", "Measurement of Length, Weight and Capacity", "Time and Calendar", "Money", "Patterns", "Data Handling"],
      English: ["Nouns", "Pronouns", "Verbs", "Adjectives", "Prepositions", "Reading Comprehension", "Paragraph Writing"],
      EVS: ["Living and Non-living Things", "Parts of a Plant", "Animals and their Food", "Our Body", "Food and Nutrition", "Water", "Houses and Shelter", "Maps and Directions", "Air and Weather"],
    },
    4: {
      Mathematics: ["Large Numbers", "Addition and Subtraction", "Multiplication", "Division", "Fractions", "Shapes and Angles", "Symmetry", "Perimeter and Area", "Measurement", "Time", "Money", "Data Handling", "Patterns"],
      English: ["Tenses", "Adverbs", "Conjunctions", "Articles", "Reading Comprehension", "Informal Letter Writing"],
      EVS: ["Plants and their Uses", "Animals and Adaptation", "Food and Digestion", "Water Conservation", "Air and Pollution", "Family and Community", "Maps and Directions", "Travel and Transport", "Our Earth"],
    },
    5: {
      Mathematics: ["Large Numbers", "Factors and Multiples", "Fractions", "Decimals", "Angles", "Perimeter and Area", "Volume", "Measurement", "Time", "Money", "Data Handling", "Patterns", "Symmetry"],
      English: ["Tenses", "Active and Passive Voice", "Direct and Indirect Speech", "Reading Comprehension", "Story Writing", "Notice Writing"],
      EVS: ["Senses in Animals", "Seeds and Germination", "Food Preservation", "Water Resources", "Human Body Systems", "Forests and Tribal Life", "Maps and Directions", "Fuels and Energy", "Rocks and Soil", "Natural Disasters"],
    },
    6: {
      Mathematics: ["Patterns in Mathematics", "Lines and Angles", "Number Play", "Data Handling and Presentation", "Prime Time", "Perimeter and Area", "Fractions", "Playing with Constructions", "Symmetry", "The Other Side of Zero"],
      Science: ["Diversity in the Living World", "Mindful Eating: A Path to a Healthy Body", "Exploring Magnets", "Measurement of Length and Motion", "Materials Around Us", "Temperature and its Measurement", "A Journey through States of Water", "Methods of Separation in Everyday Life", "Living Creatures: Exploring their Characteristics", "Nature's Treasures", "Beyond Earth"],
      "Social Science": ["Locating Places on the Earth", "Oceans and Continents", "Landforms and Life", "Timeline and Sources of History", "India's Cultural Roots", "Unity in Diversity", "Family and Community", "Grassroots Democracy", "Value of Work", "Economic Activities Around Us"],
      English: ["Nouns and Pronouns", "Tenses", "Subject-Verb Agreement", "Reading Comprehension", "Informal Letter Writing", "Paragraph Writing"],
    },
    7: {
      Mathematics: ["Integers", "Fractions and Decimals", "Data Handling", "Simple Equations", "Lines and Angles", "The Triangle and its Properties", "Comparing Quantities", "Rational Numbers", "Perimeter and Area", "Algebraic Expressions", "Exponents and Powers", "Symmetry", "Visualising Solid Shapes"],
      Science: ["Nutrition in Plants", "Nutrition in Animals", "Heat", "Acids, Bases and Salts", "Physical and Chemical Changes", "Respiration in Organisms", "Transportation in Animals and Plants", "Reproduction in Plants", "Motion and Time", "Electric Current and its Effects", "Light", "Forests: Our Lifeline", "Wastewater Story"],
      "Social Science": ["Environment", "Inside Our Earth", "Air", "Water", "New Kings and Kingdoms", "The Delhi Sultans", "The Mughal Empire", "Equality in Indian Democracy", "State Government", "Markets Around Us"],
      English: ["Tenses", "Active and Passive Voice", "Reported Speech", "Reading Comprehension", "Formal Letter Writing", "Notice Writing"],
    },
    8: {
      Mathematics: ["Rational Numbers", "Linear Equations in One Variable", "Understanding Quadrilaterals", "Data Handling", "Squares and Square Roots", "Cubes and Cube Roots", "Comparing Quantities", "Algebraic Expressions and Identities", "Mensuration", "Exponents and Powers", "Direct and Inverse Proportions", "Factorisation", "Introduction to Graphs"],
      Science: ["Crop Production and Management", "Microorganisms: Friend and Foe", "Coal and Petroleum", "Combustion and Flame", "Conservation of Plants and Animals", "Cell: Structure and Functions", "Reproduction in Animals", "Reaching the Age of Adolescence", "Force and Pressure", "Friction", "Sound", "Chemical Effects of Electric Current", "Some Natural Phenomena", "Light", "Materials: Metals and Non-metals"],
      "Social Science": ["Resources", "Land, Soil and Water Resources", "Natural Vegetation and Wildlife", "Agriculture", "Industries", "From Trade to Territory", "Colonialism and the City", "The Making of the National Movement", "The Indian Constitution", "Understanding Secularism", "Parliament and the Making of Laws", "Judiciary"],
      English: ["Tenses", "Modals", "Reported Speech", "Reading Comprehension", "Formal Letter Writing", "Article Writing"],
    },
    9: {
      Mathematics: ["Number Systems", "Polynomials", "Coordinate Geometry", "Linear Equations in Two Variables", "Introduction to Euclid's Geometry", "Lines and Angles", "Triangles", "Quadrilaterals", "Circles", "Heron's Formula", "Surface Areas and Volumes", "Statistics"],
      Science: ["Matter in Our Surroundings", "Is Matter Around Us Pure", "Atoms and Molecules", "Structure of the Atom", "The Fundamental Unit of Life", "Tissues", "Motion", "Force and Laws of Motion", "Gravitation", "Work and Energy", "Sound", "Improvement in Food Resources"],
      "Social Science": ["The French Revolution", "Socialism in Europe and the Russian Revolution", "Nazism and the Rise of Hitler", "India: Size and Location", "Physical Features of India", "Drainage", "Climate", "Natural Vegetation and Wildlife", "Population", "What is Democracy", "Constitutional Design", "Electoral Politics", "Working of Institutions", "Democratic Rights", "The Story of Village Palampur", "People as Resource", "Poverty as a Challenge", "Food Security in India"],
      English: ["Reading Comprehension", "Tenses and Modals", "Subject-Verb Agreement", "Reported Speech", "Descriptive Paragraph Writing", "Story Writing", "Diary Entry"],
    },
    10: {
      Mathematics: ["Real Numbers", "Polynomials", "Pair of Linear Equations in Two Variables", "Quadratic Equations", "Arithmetic Progressions", "Triangles", "Coordinate Geometry", "Introduction to Trigonometry", "Some Applications of Trigonometry", "Circles", "Areas Related to Circles", "Surface Areas and Volumes", "Statistics", "Probability"],
      Science: ["Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals", "Carbon and its Compounds", "Life Processes", "Control and Coordination", "How do Organisms Reproduce", "Heredity", "Light: Reflection and Refraction", "The Human Eye and the Colourful World", "Electricity", "Magnetic Effects of Electric Current", "Our Environment"],
      "Social Science": ["The Rise of Nationalism in Europe", "Nationalism in India", "The Making of a Global World", "The Age of Industrialisation", "Print Culture and the Modern World", "Resources and Development", "Forest and Wildlife Resources", "Water Resources", "Agriculture", "Minerals and Energy Resources", "Manufacturing Industries", "Lifelines of National Economy", "Power Sharing", "Federalism", "Gender, Religion and Caste", "Political Parties", "Outcomes of Democracy", "Development", "Sectors of the Indian Economy", "Money and Credit", "Globalisation and the Indian Economy"],
      English: ["Reading Comprehension", "Tenses and Modals", "Determiners", "Reported Speech", "Formal Letter Writing", "Analytical Paragraph Writing"],
    },
    11: {
      Physics: ["Units and Measurements", "Motion in a Straight Line", "Motion in a Plane", "Laws of Motion", "Work, Energy and Power", "System of Particles and Rotational Motion", "Gravitation", "Mechanical Properties of Solids", "Mechanical Properties of Fluids", "Thermal Properties of Matter", "Thermodynamics", "Kinetic Theory", "Oscillations", "Waves"],
      Chemistry: ["Some Basic Concepts of Chemistry", "Structure of Atom", "Classification of Elements and Periodicity in Properties", "Chemical Bonding and Molecular Structure", "Chemical Thermodynamics", "Equilibrium", "Redox Reactions", "Organic Chemistry: Some Basic Principles and Techniques", "Hydrocarbons"],
      Mathematics: ["Sets", "Relations and Functions", "Trigonometric Functions", "Complex Numbers and Quadratic Equations", "Linear Inequalities", "Permutations and Combinations", "Binomial Theorem", "Sequences and Series", "Straight Lines", "Conic Sections", "Introduction to Three Dimensional Geometry", "Limits and Derivatives", "Statistics", "Probability"],
      Biology: ["The Living World", "Biological Classification", "Plant Kingdom", "Animal Kingdom", "Morphology of Flowering Plants", "Anatomy of Flowering Plants", "Structural Organisation in Animals", "Cell: The Unit of Life", "Biomolecules", "Cell Cycle and Cell Division", "Photosynthesis in Higher Plants", "Respiration in Plants", "Plant Growth and Development", "Breathing and Exchange of Gases", "Body Fluids and Circulation", "Excretory Products and their Elimination", "Locomotion and Movement", "Neural Control and Coordination", "Chemical Coordination and Integration"],
      Economics: ["Introduction to Statistics", "Collection of Data", "Organisation of Data", "Presentation of Data", "Measures of Central Tendency", "Correlation", "Index Numbers", "Introduction to Microeconomics", "Theory of Consumer Behaviour", "Production and Costs", "Theory of the Firm under Perfect Competition", "Market Equilibrium"],
      Accountancy: ["Introduction to Accounting", "Theory Base of Accounting", "Recording of Transactions", "Bank Reconciliation Statement", "Trial Balance and Rectification of Errors", "Depreciation, Provisions and Reserves", "Financial Statements of Sole Proprietorship"],
      "Computer Science": ["Computer Systems and Organisation", "Introduction to Problem Solving", "Getting Started with Python", "Flow of Control", "Functions in Python", "Strings", "Lists", "Tuples and Dictionaries", "Societal Impacts"],
      English: ["Reading Comprehension", "Note Making", "Determiners and Clauses", "Speech Writing", "Debate Writing", "Poster Making"],
    },
    12: {
      Physics: ["Electric Charges and Fields", "Electrostatic Potential and Capacitance", "Current Electricity", "Moving Charges and Magnetism", "Magnetism and Matter", "Electromagnetic Induction", "Alternating Current", "Electromagnetic Waves", "Ray Optics and Optical Instruments", "Wave Optics", "Dual Nature of Radiation and Matter", "Atoms", "Nuclei", "Semiconductor Electronics"],
      Chemistry: ["Solutions", "Electrochemistry", "Chemical Kinetics", "The d and f Block Elements", "Coordination Compounds", "Haloalkanes and Haloarenes", "Alcohols, Phenols and Ethers", "Aldehydes, Ketones and Carboxylic Acids", "Amines", "Biomolecules"],
      Mathematics: ["Relations and Functions", "Inverse Trigonometric Functions", "Matrices", "Determinants", "Continuity and Differentiability", "Application of Derivatives", "Integrals", "Application of Integrals", "Differential Equations", "Vector Algebra", "Three Dimensional Geometry", "Linear Programming", "Probability"],
      Biology: ["Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health", "Principles of Inheritance and Variation", "Molecular Basis of Inheritance", "Evolution", "Human Health and Disease", "Microbes in Human Welfare", "Biotechnology: Principles and Processes", "Biotechnology and its Applications", "Organisms and Populations", "Ecosystem", "Biodiversity and Conservation"],
      Economics: ["National Income Accounting", "Money and Banking", "Determination of Income and Employment", "Government Budget and the Economy", "Balance of Payments", "Indian Economy on the Eve of Independence", "Indian Economy 1950 to 1990", "Liberalisation, Privatisation and Globalisation", "Human Capital Formation", "Rural Development", "Employment", "Environment and Sustainable Development", "Comparative Development Experiences of India and its Neighbours"],
      Accountancy: ["Accounting for Partnership Firms", "Reconstitution of a Partnership Firm", "Dissolution of Partnership Firm", "Accounting for Share Capital", "Issue and Redemption of Debentures", "Financial Statements of a Company", "Analysis of Financial Statements", "Accounting Ratios", "Cash Flow Statement"],
      "Computer Science": ["Exception Handling in Python", "File Handling in Python", "Stack", "Queue", "Sorting", "Searching", "Understanding Data", "Database Concepts", "Structured Query Language", "Computer Networks", "Data Communication", "Security Aspects"],
      English: ["Reading Comprehension", "Notice Writing", "Invitation and Reply", "Formal Letter Writing", "Article Writing", "Report Writing"],
    },
  },

  ICSE: {
    1: {
      Mathematics: ["Numbers from 1 to 50", "Numbers up to 100", "Addition", "Subtraction", "Shapes and Space", "Measurement", "Time", "Money", "Patterns"],
      English: CBSE_ENGLISH_PRIMARY,
      EVS: ["My Body", "My Family", "Plants Around Us", "Animals Around Us", "Food We Eat", "Water", "Safety and Good Habits"],
    },
    2: {
      Mathematics: ["Numbers up to 200", "Addition and Subtraction", "Multiplication", "Shapes and Patterns", "Measurement of Length and Weight", "Time", "Money", "Data Handling"],
      English: ["Nouns and Pronouns", "Action Words and Tenses", "Describing Words", "Reading Comprehension", "Sentence Formation", "Picture Story Writing"],
      EVS: ["Seasons and Weather", "Our Neighbourhood", "Means of Transport", "Parts of a Plant", "Animal Homes", "Food and Health", "Sources of Water"],
    },
    3: {
      Mathematics: ["Numbers up to 1000", "Addition and Subtraction", "Multiplication", "Division", "Fractions", "Geometrical Shapes", "Measurement", "Time", "Money", "Data Handling"],
      English: ["Nouns", "Pronouns", "Verbs", "Adjectives", "Prepositions", "Reading Comprehension", "Paragraph Writing"],
      Science: ["Living and Non-living Things", "Parts of a Plant", "Animals and their Food", "Our Body", "Food and Nutrition", "Air and Water", "Matter Around Us"],
      "Social Studies": ["Our Neighbourhood", "Family and Community", "Maps and Directions", "Our Earth", "Means of Transport", "Festivals of India"],
    },
    4: {
      Mathematics: ["Large Numbers", "Addition and Subtraction", "Multiplication", "Division", "Factors and Multiples", "Fractions", "Decimals", "Geometry: Lines and Angles", "Perimeter and Area", "Measurement", "Time", "Money", "Data Handling"],
      English: ["Tenses", "Adverbs", "Conjunctions", "Articles", "Reading Comprehension", "Informal Letter Writing"],
      Science: ["Plants: Food Factories", "Adaptations in Animals", "Food and Digestion", "Teeth and Microbes", "Matter and Materials", "Force, Work and Energy", "Our Environment"],
      "Social Studies": ["Maps and Directions", "Physical Features of India", "Climate of India", "Soil and Agriculture", "Natural Resources", "Our Rights and Duties", "Our Government"],
    },
    5: {
      Mathematics: ["Large Numbers", "Factors and Multiples", "HCF and LCM", "Fractions", "Decimals", "Percentage", "Angles", "Perimeter and Area", "Volume", "Measurement", "Time", "Data Handling"],
      English: ["Tenses", "Active and Passive Voice", "Direct and Indirect Speech", "Reading Comprehension", "Story Writing", "Notice Writing"],
      Science: ["Seeds and Germination", "Human Body Systems", "Food and Health", "Rocks and Minerals", "Air and Water", "Simple Machines", "Natural Disasters"],
      "Social Studies": ["Latitudes and Longitudes", "Movements of the Earth", "Weather and Climate", "Forests and Grasslands", "The Indian Constitution", "The United Nations"],
    },
    6: {
      Mathematics: ["Number System", "Estimation", "Integers", "Fractions", "Decimals", "Ratio and Proportion", "Introduction to Algebra", "Basic Geometrical Concepts", "Angles", "Triangles", "Quadrilaterals", "Circles", "Perimeter and Area", "Data Handling"],
      Physics: ["Physical Quantities and Measurement", "Force", "Simple Machines", "Light Energy", "Magnetism"],
      Chemistry: ["Introduction to Chemistry", "Elements, Compounds, Symbols and Formulae", "Physical and Chemical Changes", "Air and its Constituents", "Water", "Separation of Mixtures"],
      Biology: ["The Leaf", "The Flower", "The Cell", "Human Digestive System", "Habitat and Adaptation", "Health and Hygiene"],
      "History & Civics": ["The River Valley Civilisations", "The Vedic Period", "Jainism and Buddhism", "The Mauryan Empire", "The Gupta Empire", "Local Self-Government"],
      Geography: ["Representation of Geographical Features", "Maps and Globes", "Landforms of the Earth", "Water Bodies", "Minerals and Rocks", "Agriculture", "India: Physical Features"],
      English: ["Nouns and Pronouns", "Tenses", "Subject-Verb Agreement", "Reading Comprehension", "Informal Letter Writing", "Paragraph Writing"],
    },
    7: {
      Mathematics: ["Integers", "Rational Numbers", "Fractions and Decimals", "Exponents", "Ratio and Proportion", "Unitary Method", "Percent and Percentage", "Profit, Loss and Discount", "Simple Interest", "Algebraic Expressions", "Simple Linear Equations", "Set Concepts", "Lines and Angles", "Triangles", "Congruency of Triangles", "Pythagoras Theorem", "Symmetry", "Perimeter and Area", "Data Handling", "Probability"],
      Physics: ["Physical Quantities and Measurement", "Motion", "Energy", "Light Energy", "Heat", "Sound", "Electricity and Magnetism"],
      Chemistry: ["Matter and its Composition", "Physical and Chemical Changes", "Elements, Compounds and Mixtures", "Atomic Structure", "Language of Chemistry", "Metals and Non-metals", "Air and Atmosphere"],
      Biology: ["Plant and Animal Tissues", "Classification of Plants", "Classification of Animals", "Photosynthesis and Respiration", "Excretion in Living Organisms", "Nervous System", "Reproduction in Plants", "Health and Hygiene"],
      "History & Civics": ["The Medieval World", "The Delhi Sultanate", "The Mughal Empire", "Bhakti and Sufi Movements", "The Rise of Composite Culture", "Our Constitution", "Rights and Duties"],
      Geography: ["Representation of Geographical Features", "Weathering and Soil Formation", "Humidity and Rainfall", "Natural Vegetation", "Europe: Physical Features", "Africa: Physical Features"],
      English: ["Tenses", "Active and Passive Voice", "Reported Speech", "Reading Comprehension", "Formal Letter Writing", "Notice Writing"],
    },
    8: {
      Mathematics: ["Rational Numbers", "Exponents and Powers", "Squares and Square Roots", "Cubes and Cube Roots", "Playing with Numbers", "Sets", "Percent and Percentage", "Profit, Loss and Discount", "Interest", "Direct and Inverse Variations", "Algebraic Expressions", "Identities", "Factorisation", "Linear Equations", "Linear Inequations", "Understanding Shapes", "Quadrilaterals", "Area of Trapezium and Polygon", "Surface Area, Volume and Capacity", "Data Handling", "Probability"],
      Physics: ["Matter", "Physical Quantities and Measurement", "Force and Pressure", "Energy", "Light Energy", "Heat Transfer", "Sound", "Electricity"],
      Chemistry: ["Matter", "Physical and Chemical Changes", "Elements, Compounds and Mixtures", "Atomic Structure", "Language of Chemistry", "Chemical Reactions", "Hydrogen", "Water", "Carbon and its Compounds"],
      Biology: ["Transportation in Plants", "Reproduction in Plants", "Reproduction in Humans", "Ecosystems", "Endocrine System and Adolescence", "The Circulatory System", "Nervous System", "Diseases and First Aid", "Food Production"],
      "History & Civics": ["The Renaissance", "The Reformation", "The Industrial Revolution", "Rise of British Power in India", "The Revolt of 1857", "The Indian National Movement", "The United Nations", "The Indian Constitution", "Elections"],
      Geography: ["Representation of Geographical Features", "Population Dynamics", "Migration", "Urbanisation", "Natural Resources", "Energy Resources", "Industries", "Asia: Physical Features", "India: Physical Features"],
      English: ["Tenses", "Modals", "Reported Speech", "Reading Comprehension", "Formal Letter Writing", "Article Writing"],
    },
    9: {
      Mathematics: ["Rational and Irrational Numbers", "Compound Interest", "Expansions", "Factorisation", "Simultaneous Linear Equations", "Indices", "Logarithms", "Triangles", "Mid-point Theorem", "Pythagoras Theorem", "Rectilinear Figures", "Circle", "Statistics", "Mensuration", "Trigonometry", "Co-ordinate Geometry"],
      Physics: ["Measurements and Experimentation", "Motion in One Dimension", "Laws of Motion", "Fluids: Pressure and Upthrust", "Heat and Energy", "Reflection of Light", "Propagation of Sound Waves", "Current Electricity", "Magnetism"],
      Chemistry: ["The Language of Chemistry", "Chemical Changes and Reactions", "Water", "Atomic Structure and Chemical Bonding", "The Periodic Table", "Study of the First Element: Hydrogen", "Study of Gas Laws", "Atmospheric Pollution"],
      Biology: ["Cell: The Unit of Life", "Tissues", "The Flower", "Pollination and Fertilisation", "Seeds: Structure and Germination", "Respiration in Plants", "Five Kingdom Classification", "Economic Importance of Bacteria and Fungi", "Nutrition", "Digestive System", "Movement and Locomotion", "Skin", "Respiratory System", "Diseases: Cause and Control", "Waste Generation and Management"],
      "History & Civics": ["The Harappan Civilisation", "The Vedic Period", "Jainism and Buddhism", "The Mauryan Empire", "The Sangam Age", "The Age of the Guptas", "The Cholas", "The Delhi Sultanate", "The Mughal Empire", "The Composite Culture", "Renaissance and Reformation", "Industrial Revolution", "Our Constitution", "Fundamental Rights", "Directive Principles of State Policy", "Fundamental Duties"],
      Geography: ["Earth as a Planet", "Geographic Grid: Latitudes and Longitudes", "Rotation and Revolution", "Earth's Structure", "Landforms of the Earth", "Rocks", "Volcanoes", "Earthquakes", "Weathering", "Denudation", "Hydrosphere", "Composition and Structure of the Atmosphere", "Pollution", "Natural Regions of the World"],
      "Computer Applications": ["Introduction to Object Oriented Programming Concepts", "Elementary Concept of Objects and Classes", "Values and Data Types", "Operators in Java", "Input in Java", "Mathematical Library Methods", "Conditional Constructs in Java", "Iterative Constructs in Java", "Nested Loops", "Computing and Ethics"],
      English: ["Reading Comprehension", "Tenses", "Prepositions", "Transformation of Sentences", "Composition Writing", "Formal Letter Writing"],
    },
    10: {
      Mathematics: ["Goods and Services Tax", "Banking: Recurring Deposits", "Shares and Dividends", "Linear Inequations", "Quadratic Equations", "Ratio and Proportion", "Remainder and Factor Theorem", "Matrices", "Arithmetic Progression", "Geometric Progression", "Reflection", "Section and Mid-point Formula", "Equation of a Line", "Similarity", "Loci", "Circles", "Constructions", "Mensuration: Cylinder, Cone and Sphere", "Trigonometric Identities", "Heights and Distances", "Graphical Representation", "Measures of Central Tendency", "Probability"],
      Physics: ["Force", "Work, Energy and Power", "Machines", "Refraction of Light at Plane Surfaces", "Refraction through a Lens", "Spectrum", "Sound", "Current Electricity", "Household Circuits", "Electromagnetism", "Calorimetry", "Radioactivity"],
      Chemistry: ["Periodic Properties and Variations of Properties", "Chemical Bonding", "Acids, Bases and Salts", "Analytical Chemistry", "Mole Concept and Stoichiometry", "Electrolysis", "Metallurgy", "Study of Compounds: Hydrogen Chloride", "Study of Compounds: Ammonia", "Study of Compounds: Nitric Acid", "Study of Compounds: Sulphuric Acid", "Organic Chemistry"],
      Biology: ["Cell Cycle and Cell Division", "Genetics", "Absorption by Roots", "Transpiration", "Photosynthesis", "Chemical Coordination in Plants", "The Circulatory System", "The Excretory System", "The Nervous System", "Sense Organs", "The Endocrine System", "The Reproductive System", "Human Evolution", "Population", "Pollution"],
      "History & Civics": ["The Union Parliament", "The President and the Vice-President", "The Prime Minister and the Council of Ministers", "The Supreme Court", "The High Courts and Subordinate Courts", "The First War of Independence 1857", "Growth of Nationalism", "Early Nationalists and Assertive Nationalists", "Mahatma Gandhi and the National Movement", "Quit India Movement", "Forward Bloc and the INA", "Independence and Partition of India", "The First World War", "Rise of Dictatorships", "The Second World War", "The United Nations", "Non-Aligned Movement"],
      Geography: ["Interpretation of Topographical Maps", "Location, Extent and Physical Features of India", "Climate of India", "Soil Resources", "Natural Vegetation of India", "Water Resources", "Mineral and Energy Resources", "Agriculture in India", "Manufacturing Industries", "Transport", "Waste Management"],
      "Computer Applications": ["User-defined Methods", "Class as the Basis of all Computation", "Constructors", "Library Classes", "Encapsulation", "Arrays", "String Handling"],
      English: ["Reading Comprehension", "Tenses and Modals", "Transformation of Sentences", "Prepositions and Phrasal Verbs", "Composition Writing", "Formal Letter Writing", "Notice and Email Writing"],
    },
  },

  ISC: {
    11: {
      Physics: ["Units and Measurements", "Motion in One Dimension", "Motion in a Plane", "Laws of Motion", "Work, Power and Energy", "Motion of System of Particles and Rigid Body", "Gravitation", "Properties of Bulk Matter", "Heat and Thermodynamics", "Kinetic Theory of Gases", "Oscillations", "Waves"],
      Chemistry: ["Some Basic Concepts of Chemistry", "Structure of Atom", "Classification of Elements and Periodicity", "Chemical Bonding and Molecular Structure", "Chemical Thermodynamics", "Equilibrium", "Redox Reactions", "Organic Chemistry: Basic Principles and Techniques", "Hydrocarbons"],
      Mathematics: ["Sets and Functions", "Trigonometry", "Principle of Mathematical Induction", "Complex Numbers", "Quadratic Equations", "Permutations and Combinations", "Binomial Theorem", "Sequence and Series", "Straight Lines", "Circles", "Conic Sections", "Introduction to Three-dimensional Geometry", "Limits and Derivatives", "Statistics", "Probability"],
      Biology: ["Diversity of Living Organisms", "Structural Organisation in Plants and Animals", "Cell: Structure and Function", "Biomolecules", "Cell Cycle and Cell Division", "Photosynthesis", "Respiration in Plants", "Plant Growth and Development", "Digestion and Absorption", "Breathing and Exchange of Gases", "Body Fluids and Circulation", "Excretory Products and their Elimination", "Locomotion and Movement", "Neural Control and Coordination", "Chemical Coordination and Integration"],
      "Computer Science": ["Number Systems", "Propositional Logic", "Hardware: Logic Gates", "Object-Oriented Programming in Java", "Primitive Values and Wrapper Classes", "Arrays and Strings", "Recursion", "Implementation of Algorithms", "Trends in Computing and Ethics"],
      Economics: ["Basic Concepts of Economics", "Indian Economy: Growth and Development", "Statistics for Economics: Data Collection", "Measures of Central Tendency", "Measures of Dispersion", "Correlation", "Index Numbers"],
      Accounts: ["Basic Accounting Concepts", "Journal and Ledger", "Subsidiary Books", "Bank Reconciliation Statement", "Trial Balance", "Depreciation", "Financial Statements of Sole Proprietorship"],
      Commerce: ["Business Environment", "Forms of Business Organisations", "Trade", "Banking", "Insurance"],
      English: ["Reading Comprehension", "Directed Writing", "Proposal Writing", "Grammar: Transformation of Sentences", "Composition Writing"],
    },
    12: {
      Physics: ["Electric Charges and Fields", "Electrostatic Potential and Capacitance", "Current Electricity", "Moving Charges and Magnetism", "Magnetism and Matter", "Electromagnetic Induction", "Alternating Current", "Electromagnetic Waves", "Ray Optics and Optical Instruments", "Wave Optics", "Dual Nature of Radiation and Matter", "Atoms", "Nuclei", "Semiconductor Electronics"],
      Chemistry: ["Solutions", "Electrochemistry", "Chemical Kinetics", "d and f Block Elements", "Coordination Compounds", "Haloalkanes and Haloarenes", "Alcohols, Phenols and Ethers", "Aldehydes, Ketones and Carboxylic Acids", "Amines", "Biomolecules", "Polymers"],
      Mathematics: ["Relations and Functions", "Matrices and Determinants", "Continuity and Differentiability", "Applications of Derivatives", "Indefinite Integrals", "Definite Integrals", "Application of Integrals", "Differential Equations", "Probability", "Vectors", "Three-dimensional Geometry", "Application of Calculus in Commerce and Economics", "Linear Regression", "Linear Programming"],
      Biology: ["Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health", "Principles of Inheritance and Variation", "Molecular Basis of Inheritance", "Evolution", "Human Health and Disease", "Microbes in Human Welfare", "Biotechnology: Principles and Processes", "Biotechnology and its Applications", "Organisms and Populations", "Ecosystem", "Biodiversity and Conservation"],
      "Computer Science": ["Boolean Algebra", "Computer Hardware", "Arrays", "Strings", "Recursion", "Inheritance, Interfaces and Polymorphism", "Data Structures: Stacks, Queues and Linked Lists", "Complexity and Big O Notation"],
      Economics: ["Theory of Demand", "Theory of Supply", "Market Equilibrium", "Theory of Production", "Costs and Revenue", "Market Structures", "National Income", "Money and Banking", "Government Budget", "Balance of Payments"],
      Accounts: ["Partnership Accounts", "Admission of a Partner", "Retirement and Death of a Partner", "Dissolution of Partnership", "Issue of Shares", "Issue of Debentures", "Analysis of Financial Statements", "Ratio Analysis", "Cash Flow Statement"],
      Commerce: ["Business Environment", "Financing", "Management", "Marketing"],
      English: ["Reading Comprehension", "Directed Writing", "Proposal Writing", "Grammar: Transformation of Sentences", "Composition Writing"],
    },
  },
};
