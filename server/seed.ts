import crypto from 'crypto';
import type { DatabaseCollections } from './db.ts';
import { hashPassword } from './auth.ts';
import { computeLevelFromXp, getPreviousDateKey } from './gamification.ts';
import type {
  AchievementDoc,
  DailyActivityDoc,
  PuzzleAttemptDoc,
  PuzzleDoc,
  QuizAttemptDoc,
  QuizQuestionDoc,
  TopicDoc,
  UserAchievementDoc,
  UserDoc,
  UserProgressDoc,
} from './types.ts';

export const DEMO_USER_EMAIL = 'maya.lin@learnloop.edu';
export const DEMO_USER_PASSWORD = 'DemoUser2026!';

const SEED_TOPICS: TopicDoc[] = [
  {
    _id: 'topic-math',
    slug: 'mathematics',
    title: 'Mathematics',
    tagline: 'Number symmetries, ratios & geometric proof',
    description:
      'Discover how patterns, primes, and proportions govern shapes, growth spirals, and balance.',
    accentColor: '#5B4FE9',
    imageUrl: '/src/assets/images/topic_mathematics_1797333027821.jpg',
    order: 1,
  },
  {
    _id: 'topic-science',
    slug: 'science',
    title: 'Science',
    tagline: 'Energy, optics, cells & physical laws',
    description:
      'Experiment with circuits, light refraction, pH equilibrium, and planetary mechanics.',
    accentColor: '#0284C7',
    imageUrl: '/src/assets/images/topic_science_1797333029394.jpg',
    order: 2,
  },
  {
    _id: 'topic-cs',
    slug: 'computer-science',
    title: 'Computer Science',
    tagline: 'Binary logic, algorithms & data structures',
    description:
      'Trace sorting steps, decode binary weights, connect logic gates, and debug recursive flows.',
    accentColor: '#4F46E5',
    imageUrl: '/src/assets/images/topic_computer_science_1797333030134.jpg',
    order: 3,
  },
  {
    _id: 'topic-logic',
    slug: 'logical-reasoning',
    title: 'Logical Reasoning',
    tagline: 'Deduction, constraints & spatial thinking',
    description:
      'Untangle paradoxes, deduce truth-tellers from liars, and balance multi-variable constraints.',
    accentColor: '#EA580C',
    imageUrl: '/src/assets/images/topic_logical_reasoning_1797333028413.jpg',
    order: 4,
  },
  {
    _id: 'topic-gk',
    slug: 'general-knowledge',
    title: 'General Knowledge',
    tagline: 'History, inventions, geography & culture',
    description:
      'Connect milestones of human discovery, classical inventions, ecosystems, and world capitals.',
    accentColor: '#059669',
    imageUrl: '/src/assets/images/topic_general_knowledge_1797333029449.jpg',
    order: 5,
  },
];

const SEED_PUZZLES: PuzzleDoc[] = [
  // ================= MATHEMATICS (6 puzzles) =================
  {
    _id: 'puz-math-1',
    topicSlug: 'mathematics',
    title: 'Pascal’s Diagonal Pulse',
    type: 'pattern',
    difficulty: 'easy',
    points: 40,
    prompt: 'Observe how each number grows by consecutive triangular steps: 1, 3, 6, 10, 15, ?',
    hint: 'Look at the difference between adjacent numbers: +2, +3, +4, +5...',
    explanation:
      'These are triangular numbers T(n) = n(n+1)/2. Adding +6 to 15 gives 21, which builds a 6-row equilateral triangle of dots.',
    interactiveData: {
      sequence: ['1', '3', '6', '10', '15', '?'],
      missingIndex: 5,
      visualStyle: 'numbers',
      options: ['19', '20', '21', '24'],
    },
    solution: '21',
  },
  {
    _id: 'puz-math-2',
    topicSlug: 'mathematics',
    title: 'The Lever Torque Discovery',
    type: 'discovery',
    difficulty: 'medium',
    points: 75,
    prompt:
      'A 6 kg stone sits 4 meters left of the fulcrum (Torque = 24 kg·m). Adjust the right mass and distance so the beam balances horizontally.',
    hint: 'Rotational equilibrium happens when Right Mass × Right Distance equals 24.',
    explanation:
      'Archimedes’ Law of the Lever states that opposing torques must match: m₁ × d₁ = m₂ × d₂. Any pair multiplying to 24 (such as 4 kg at 6 m or 8 kg at 3 m) balances the beam.',
    interactiveData: {
      labType: 'scale_balance',
      leftMass: 6,
      leftDistance: 4,
      targetTorque: 24,
      controls: [
        { key: 'mass', label: 'Right Mass', min: 1, max: 12, step: 1, unit: 'kg', initial: 2 },
        { key: 'distance', label: 'Right Distance', min: 1, max: 10, step: 1, unit: 'm', initial: 5 },
      ],
    },
    solution: { type: 'product_match', keys: ['mass', 'distance'], target: 24 },
  },
  {
    _id: 'puz-math-3',
    topicSlug: 'mathematics',
    title: 'Order of Magnitude Ladder',
    type: 'sequence',
    difficulty: 'medium',
    points: 60,
    prompt: 'Arrange these mathematical expressions from smallest value to largest value.',
    hint: 'Compare 2⁵ = 32, 3³ = 27, 4! = 24, and √900 = 30.',
    explanation:
      'Evaluating each reveals 4! = 24 < 3³ = 27 < √900 = 30 < 2⁵ = 32. Comparing across factorials, powers, and roots builds numeric intuition.',
    interactiveData: {
      instruction: 'Order from smallest (top) to largest (bottom)',
      items: [
        { id: 'm-sq', label: '√900', detail: 'Principal square root' },
        { id: 'm-pow2', label: '2⁵', detail: 'Binary power' },
        { id: 'm-fact', label: '4!', detail: 'Factorial 4×3×2×1' },
        { id: 'm-cube', label: '3³', detail: 'Cubic power' },
      ],
    },
    solution: ['m-fact', 'm-cube', 'm-sq', 'm-pow2'],
  },
  {
    _id: 'puz-math-4',
    topicSlug: 'mathematics',
    title: 'Geometric Ratio Matcher',
    type: 'matching',
    difficulty: 'easy',
    points: 50,
    prompt: 'Match each geometric property to its defining formula.',
    hint: 'Circles involve π, while triangles always halve base × height.',
    explanation:
      'Area of a circle is πr², circumference is 2πr, triangle area is ½bh, and interior angles of a triangle always sum to 180°.',
    interactiveData: {
      leftLabel: 'Concept',
      rightLabel: 'Formula / Constant',
      pairs: [
        { id: 'g1', left: 'Circle Area', right: 'π × r²' },
        { id: 'g2', left: 'Circle Circumference', right: '2 × π × r' },
        { id: 'g3', left: 'Triangle Area', right: '½ × base × height' },
        { id: 'g4', left: 'Triangle Angle Sum', right: '180°' },
      ],
    },
    solution: {
      g1: 'π × r²',
      g2: '2 × π × r',
      g3: '½ × base × height',
      g4: '180°',
    },
  },
  {
    _id: 'puz-math-5',
    topicSlug: 'mathematics',
    title: 'Prime Locker Riddle',
    type: 'logic',
    difficulty: 'hard',
    points: 90,
    prompt: 'Which two-digit number satisfies all three mathematical clues?',
    hint: 'Primes between 30 and 50 with digits summing to 10 leave very few candidates.',
    explanation:
      'Primes between 30 and 50 are 31, 37, 41, 43, 47. Only 37 (3+7=10) and 46 (not prime) sum to 10? Wait: 3+7=10, and 37 mod 5 = 2! Let’s verify: 37 is prime, 3+7=10, remainder when divided by 5 is 2.',
    interactiveData: {
      clues: [
        'It is a prime number strictly between 30 and 50.',
        'Its two digits add up to 10.',
        'Dividing it by 5 leaves a remainder of 2.',
      ],
      question: 'Select the unique matching prime number:',
      options: ['31', '37', '43', '47'],
    },
    solution: '37',
  },
  {
    _id: 'puz-math-6',
    topicSlug: 'mathematics',
    title: 'Unscramble the Theorem',
    type: 'word',
    difficulty: 'medium',
    points: 55,
    prompt: 'Assemble the tiles to name the number sequence where each term is the sum of the two preceding ones.',
    hint: 'Italian mathematician Leonardo of Pisa popularized 1, 1, 2, 3, 5, 8, 13...',
    explanation:
      'The Fibonacci sequence appears throughout phyllotaxis (sunflower spirals, pinecones) and converges toward the Golden Ratio φ ≈ 1.618.',
    interactiveData: {
      mode: 'anagram_tiles',
      promptClue: 'Spiral sequence: 1, 1, 2, 3, 5, 8, 13...',
      letterBank: ['F', 'I', 'B', 'O', 'N', 'A', 'C', 'C', 'I'],
      targetLength: 9,
    },
    solution: 'FIBONACCI',
  },

  // ================= SCIENCE (6 puzzles) =================
  {
    _id: 'puz-sci-1',
    topicSlug: 'science',
    title: 'Ohm’s Law Circuit Lab',
    type: 'discovery',
    difficulty: 'medium',
    points: 75,
    prompt:
      'Power an LED safely at exactly 3.0 Amperes of current. Tune the Voltage and Resistance sliders using Ohm’s Law (I = V / R).',
    hint: 'Current equals Voltage divided by Resistance. Try setting Voltage to 12 V and Resistance to 4 Ω.',
    explanation:
      'Georg Ohm discovered that electrical current (I) is directly proportional to voltage (V) and inversely proportional to resistance (R): I = V / R.',
    interactiveData: {
      labType: 'circuit_ohm',
      targetCurrent: 3,
      controls: [
        { key: 'voltage', label: 'Voltage (V)', min: 3, max: 24, step: 3, unit: 'V', initial: 6 },
        { key: 'resistance', label: 'Resistance (R)', min: 1, max: 10, step: 1, unit: 'Ω', initial: 6 },
      ],
    },
    solution: { type: 'ratio_match', numerator: 'voltage', denominator: 'resistance', target: 3 },
  },
  {
    _id: 'puz-sci-2',
    topicSlug: 'science',
    title: 'Electromagnetic Spectrum Order',
    type: 'sequence',
    difficulty: 'medium',
    points: 65,
    prompt: 'Order these electromagnetic waves from longest wavelength (lowest energy) to shortest wavelength (highest energy).',
    hint: 'Radio waves span meters, while gamma rays are smaller than atomic nuclei.',
    explanation:
      'Wavelength decreases and photon energy increases across the spectrum: Radio Waves → Infrared → Visible Light → Ultraviolet → X-Rays.',
    interactiveData: {
      instruction: 'Order from longest wavelength (top) to shortest (bottom)',
      items: [
        { id: 'w-uv', label: 'Ultraviolet', detail: '10 nm – 400 nm' },
        { id: 'w-radio', label: 'Radio Waves', detail: 'Meters to kilometers' },
        { id: 'w-vis', label: 'Visible Light', detail: '400 nm – 700 nm' },
        { id: 'w-ir', label: 'Infrared', detail: 'Thermal radiation' },
      ],
    },
    solution: ['w-radio', 'w-ir', 'w-vis', 'w-uv'],
  },
  {
    _id: 'puz-sci-3',
    topicSlug: 'science',
    title: 'Cellular Organelle Pairs',
    type: 'matching',
    difficulty: 'easy',
    points: 50,
    prompt: 'Connect each eukaryotic organelle with its primary biological role.',
    hint: 'Chloroplasts capture sunlight; mitochondria convert glucose into ATP.',
    explanation:
      'Cells divide labor across specialized organelles: mitochondria generate ATP, ribosomes synthesize proteins, chloroplasts run photosynthesis, and the nucleus stores DNA.',
    interactiveData: {
      leftLabel: 'Organelle',
      rightLabel: 'Primary Role',
      pairs: [
        { id: 'c1', left: 'Mitochondrion', right: 'Generates cellular ATP energy' },
        { id: 'c2', left: 'Ribosome', right: 'Assembles amino acids into proteins' },
        { id: 'c3', left: 'Chloroplast', right: 'Converts sunlight into sugars' },
        { id: 'c4', left: 'Nucleus', right: 'Protects genetic DNA blueprint' },
      ],
    },
    solution: {
      c1: 'Generates cellular ATP energy',
      c2: 'Assembles amino acids into proteins',
      c3: 'Converts sunlight into sugars',
      c4: 'Protects genetic DNA blueprint',
    },
  },
  {
    _id: 'puz-sci-4',
    topicSlug: 'science',
    title: 'Noble Gas Atomic Ladder',
    type: 'pattern',
    difficulty: 'hard',
    points: 85,
    prompt: 'Complete the atomic numbers of the Noble Gases (Group 18): 2, 10, 18, 36, ?',
    hint: 'Electron shell capacities grow by +8, +8, +18, +18...',
    explanation:
      'Helium (2), Neon (10), Argon (18), Krypton (36), and Xenon (54) each have completely filled outer electron shells, making them chemically stable.',
    interactiveData: {
      sequence: ['2 (He)', '10 (Ne)', '18 (Ar)', '36 (Kr)', '? (Xe)'],
      missingIndex: 4,
      visualStyle: 'numbers',
      options: ['48', '52', '54', '60'],
    },
    solution: '54',
  },
  {
    _id: 'puz-sci-5',
    topicSlug: 'science',
    title: 'Spectrum Splitter Word',
    type: 'word',
    difficulty: 'easy',
    points: 45,
    prompt: 'Spell the physical phenomenon that bends light when it enters glass or water at an angle.',
    hint: 'Light slows down in denser media, bending its path (R _ F _ A _ T _ O _).',
    explanation:
      'Refraction occurs because light changes speed between materials of different refractive indices, governed by Snell’s Law.',
    interactiveData: {
      mode: 'anagram_tiles',
      promptClue: 'Bending of light waves across media',
      letterBank: ['R', 'E', 'F', 'R', 'A', 'C', 'T', 'I', 'O', 'N'],
      targetLength: 10,
    },
    solution: 'REFRACTION',
  },
  {
    _id: 'puz-sci-6',
    topicSlug: 'science',
    title: 'Unknown Liquid Identification',
    type: 'logic',
    difficulty: 'medium',
    points: 65,
    prompt: 'Three clear beakers hold Pure Water, Vinegar, and Salt Water. Deduce which beaker holds Vinegar.',
    hint: 'Vinegar is acidic (pH < 7) and turns blue litmus paper red.',
    explanation:
      'Vinegar contains acetic acid (pH ~2.5), turning blue litmus red. Salt water conducts electricity strongly at neutral pH 7, while pure water does neither.',
    interactiveData: {
      clues: [
        'Beaker A conducts electricity strongly and leaves litmus paper unchanged.',
        'Beaker B turns blue litmus paper red.',
        'Beaker C has neutral pH 7 and very low electrical conductivity.',
      ],
      question: 'Which beaker contains Vinegar?',
      options: ['Beaker A', 'Beaker B', 'Beaker C', 'Cannot be determined'],
    },
    solution: 'Beaker B',
  },

  // ================= COMPUTER SCIENCE (6 puzzles) =================
  {
    _id: 'puz-cs-1',
    topicSlug: 'computer-science',
    title: 'Binary Bit-Switch Builder',
    type: 'discovery',
    difficulty: 'easy',
    points: 55,
    prompt: 'Flip the 6 binary switches (32, 16, 8, 4, 2, 1) to represent the decimal number 42.',
    hint: '42 = 32 + 8 + 2. Turn ON those three place-value switches!',
    explanation:
      'Every integer has a unique base-2 representation: 101010₂ = 1×32 + 0×16 + 1×8 + 0×4 + 1×2 + 0×1 = 42.',
    interactiveData: {
      labType: 'binary_weights',
      targetDecimal: 42,
      weights: [32, 16, 8, 4, 2, 1],
    },
    solution: { type: 'binary_target', target: 42 },
  },
  {
    _id: 'puz-cs-2',
    topicSlug: 'computer-science',
    title: 'Big-O Complexity Ladder',
    type: 'sequence',
    difficulty: 'hard',
    points: 90,
    prompt: 'Order these time complexities from fastest (most scalable for large n) to slowest.',
    hint: 'Constant time O(1) always finishes first; quadratic O(n²) grows fastest here.',
    explanation:
      'As input size n grows, O(1) < O(log n) < O(n) < O(n log n) < O(n²). Choosing O(n log n) Merge Sort over O(n²) Bubble Sort saves millions of operations.',
    interactiveData: {
      instruction: 'Order from fastest (top) to slowest (bottom)',
      items: [
        { id: 'big-nlogn', label: 'O(n log n)', detail: 'Merge Sort' },
        { id: 'big-1', label: 'O(1)', detail: 'Hash table lookup' },
        { id: 'big-n2', label: 'O(n²)', detail: 'Nested loop scan' },
        { id: 'big-logn', label: 'O(log n)', detail: 'Binary search' },
      ],
    },
    solution: ['big-1', 'big-logn', 'big-nlogn', 'big-n2'],
  },
  {
    _id: 'puz-cs-3',
    topicSlug: 'computer-science',
    title: 'Bitwise Shift Pattern',
    type: 'pattern',
    difficulty: 'medium',
    points: 60,
    prompt: 'Observe the output of shifting left and adding 1: 1, 3, 7, 15, 31, ?',
    hint: 'Each value is 2ⁿ − 1, or double the previous value plus 1.',
    explanation:
      'In binary, these are all-1 bitmasks: 1₂, 11₂, 111₂, 1111₂, 11111₂. The next is 111111₂ = 63 (2⁶ − 1).',
    interactiveData: {
      sequence: ['1', '3', '7', '15', '31', '?'],
      missingIndex: 5,
      visualStyle: 'binary',
      options: ['47', '62', '63', '64'],
    },
    solution: '63',
  },
  {
    _id: 'puz-cs-4',
    topicSlug: 'computer-science',
    title: 'Data Structure Matcher',
    type: 'matching',
    difficulty: 'easy',
    points: 50,
    prompt: 'Pair each data structure with its core access behavior.',
    hint: 'Stacks behave like a pile of plates (LIFO); Queues behave like a ticket line (FIFO).',
    explanation:
      'Stacks pop the newest item (LIFO), Queues dequeue the oldest item (FIFO), Hash Maps map keys in O(1) average time, and Trees organize hierarchy.',
    interactiveData: {
      leftLabel: 'Structure',
      rightLabel: 'Behavior',
      pairs: [
        { id: 'ds1', left: 'Stack', right: 'Last-In, First-Out (LIFO)' },
        { id: 'ds2', left: 'Queue', right: 'First-In, First-Out (FIFO)' },
        { id: 'ds3', left: 'Hash Map', right: 'Key-to-bucket O(1) lookup' },
        { id: 'ds4', left: 'Binary Search Tree', right: 'Sorted left/right branching' },
      ],
    },
    solution: {
      ds1: 'Last-In, First-Out (LIFO)',
      ds2: 'First-In, First-Out (FIFO)',
      ds3: 'Key-to-bucket O(1) lookup',
      ds4: 'Sorted left/right branching',
    },
  },
  {
    _id: 'puz-cs-5',
    topicSlug: 'computer-science',
    title: 'Logic Gate Output Trace',
    type: 'logic',
    difficulty: 'medium',
    points: 70,
    prompt: 'Given inputs A = 1, B = 0, C = 1, evaluate: (A AND B) OR (NOT B AND C).',
    hint: 'First evaluate (1 AND 0) = 0. Then evaluate (NOT 0 AND 1).',
    explanation:
      'A AND B = 1 AND 0 = 0. NOT B = 1, so (NOT B AND C) = 1 AND 1 = 1. Finally, 0 OR 1 = 1 (True).',
    interactiveData: {
      clues: [
        'Input A = 1 (True), B = 0 (False), C = 1 (True)',
        'Expression: (A AND B) OR (NOT B AND C)',
        'AND requires both inputs to be 1; OR requires at least one 1.',
      ],
      question: 'What is the final boolean output?',
      options: ['0 (False)', '1 (True)', 'Undefined', 'Alternating'],
    },
    solution: '1 (True)',
  },
  {
    _id: 'puz-cs-6',
    topicSlug: 'computer-science',
    title: 'Self-Calling Concept',
    type: 'word',
    difficulty: 'medium',
    points: 55,
    prompt: 'Unscramble the programming technique where a function solves a problem by calling itself on smaller inputs.',
    hint: 'Starts with R, requires a base case so it does not loop forever.',
    explanation:
      'Recursion breaks a large problem (like traversing a tree or sorting with Merge Sort) into identical smaller subproblems until reaching a base case.',
    interactiveData: {
      mode: 'anagram_tiles',
      promptClue: 'Function calling itself toward a base case',
      letterBank: ['R', 'E', 'C', 'U', 'R', 'S', 'I', 'O', 'N'],
      targetLength: 9,
    },
    solution: 'RECURSION',
  },

  // ================= LOGICAL REASONING (6 puzzles) =================
  {
    _id: 'puz-log-1',
    topicSlug: 'logical-reasoning',
    title: 'Knights & Knaves Island',
    type: 'logic',
    difficulty: 'hard',
    points: 95,
    prompt:
      'On an island, Knights always tell the truth and Knaves always lie. You meet Maya and Leo. Maya says: "At least one of us is a Knave." What are they?',
    hint: 'Test if Maya could be a Knave: if she lies, neither is a Knave—contradiction!',
    explanation:
      'If Maya were a Knave, her statement "at least one is a Knave" would be true, which is impossible for a Knave! Thus Maya must be a Knight, making her statement true—so Leo must be the Knave.',
    interactiveData: {
      clues: [
        'Knights ALWAYS tell the truth.',
        'Knaves ALWAYS lie.',
        'Maya says: "At least one of us is a Knave."',
      ],
      question: 'Deduce Maya and Leo’s true identities:',
      options: [
        'Maya is a Knight, Leo is a Knave',
        'Maya is a Knave, Leo is a Knight',
        'Both are Knights',
        'Both are Knaves',
      ],
    },
    solution: 'Maya is a Knight, Leo is a Knave',
  },
  {
    _id: 'puz-log-2',
    topicSlug: 'logical-reasoning',
    title: 'Rotational Matrix Pattern',
    type: 'pattern',
    difficulty: 'easy',
    points: 45,
    prompt: 'A compass arrow rotates 90° clockwise each step: ↑, →, ↓, ←, ↑, ?',
    hint: 'Four 90° steps complete one full 360° circle.',
    explanation:
      'Every 4 steps returns to North (↑). Step 5 is ↑, so Step 6 rotates 90° clockwise to East (→).',
    interactiveData: {
      sequence: ['↑', '→', '↓', '←', '↑', '?'],
      missingIndex: 5,
      visualStyle: 'symbols',
      options: ['↑', '→', '↓', '←'],
    },
    solution: '→',
  },
  {
    _id: 'puz-log-3',
    topicSlug: 'logical-reasoning',
    title: 'The 12-Coin Balance Discovery',
    type: 'discovery',
    difficulty: 'medium',
    points: 70,
    prompt:
      'Discover the optimal split size on a two-pan balance scale to guarantee finding 1 heavier counterfeit coin among 9 coins in just 2 weighings.',
    hint: 'Information theory: a scale has 3 outcomes (left heavy, right heavy, balanced), so split into 3 equal groups!',
    explanation:
      'Splitting 9 coins into groups of 3 (weighing 3 vs 3, leaving 3 off-scale) divides possibilities by 3 each weighing: 3² = 9 coins solved in just 2 weighings!',
    interactiveData: {
      labType: 'ratio_mixer',
      goalText: 'Put the exact number of coins per pan for Weighing #1 (leaving the remainder off-scale)',
      controls: [
        { key: 'leftPan', label: 'Left Pan Coins', min: 1, max: 4, step: 1, unit: 'coins', initial: 1 },
        { key: 'rightPan', label: 'Right Pan Coins', min: 1, max: 4, step: 1, unit: 'coins', initial: 1 },
      ],
    },
    solution: { type: 'exact_object', expected: { leftPan: 3, rightPan: 3 } },
  },
  {
    _id: 'puz-log-4',
    topicSlug: 'logical-reasoning',
    title: 'River Crossing Sequence',
    type: 'sequence',
    difficulty: 'medium',
    points: 65,
    prompt:
      'Arrange the safe sequence to ferry a Fox, a Goose, and a bag of Grain across a river (only 1 item fits in the boat with you; Fox eats Goose, Goose eats Grain if left alone).',
    hint: 'Take the Goose first so Fox and Grain remain safely together!',
    explanation:
      'Step 1: Ferry Goose over. Step 2: Return alone, ferry Fox over, and bring Goose back! Step 3: Leave Goose, ferry Grain over to join Fox. Step 4: Return alone and ferry Goose.',
    interactiveData: {
      instruction: 'Order the 4 safe river crossings from first to last',
      items: [
        { id: 'r3', label: 'Ferry Grain over to Fox', detail: 'Leave Goose on starting bank' },
        { id: 'r1', label: 'Ferry Goose across first', detail: 'Fox & Grain stay safely behind' },
        { id: 'r4', label: 'Return alone & ferry Goose last', detail: 'All three arrive safely' },
        { id: 'r2', label: 'Ferry Fox over, bring Goose back', detail: 'Never leave Fox with Goose' },
      ],
    },
    solution: ['r1', 'r2', 'r3', 'r4'],
  },
  {
    _id: 'puz-log-5',
    topicSlug: 'logical-reasoning',
    title: 'Fallacy & Inference Match',
    type: 'matching',
    difficulty: 'hard',
    points: 85,
    prompt: 'Match each logical reasoning principle to its real-world example.',
    hint: 'Modus Ponens is "If P then Q; P; therefore Q."',
    explanation:
      'Recognizing formal inference rules (Modus Ponens, Contrapositive) and classic fallacies sharpens critical thinking.',
    interactiveData: {
      leftLabel: 'Logical Form',
      rightLabel: 'Example',
      pairs: [
        { id: 'lg1', left: 'Modus Ponens', right: 'If it rains, grass gets wet. It rained → wet grass.' },
        { id: 'lg2', left: 'Contrapositive', right: 'If P → Q, then Not-Q → Not-P.' },
        { id: 'lg3', left: 'Correlation ≠ Causation', right: 'Ice cream sales & sunburns both rise in July.' },
        { id: 'lg4', left: 'Counterexample', right: 'Number 2 disproves "all primes are odd".' },
      ],
    },
    solution: {
      lg1: 'If it rains, grass gets wet. It rained → wet grass.',
      lg2: 'If P → Q, then Not-Q → Not-P.',
      lg3: 'Ice cream sales & sunburns both rise in July.',
      lg4: 'Number 2 disproves "all primes are odd".',
    },
  },
  {
    _id: 'puz-log-6',
    topicSlug: 'logical-reasoning',
    title: 'Name the Self-Contradiction',
    type: 'word',
    difficulty: 'easy',
    points: 45,
    prompt: 'Spell the term for a seemingly absurd or self-contradictory statement that reveals a deeper truth.',
    hint: 'Featured in the title of our learning theme: "The Playful _______ of Learning."',
    explanation:
      'A paradox challenges intuition—such as discovering that playful experimentation teaches deeper mastery than passive memorization.',
    interactiveData: {
      mode: 'anagram_tiles',
      promptClue: 'Seeming contradiction that reveals deeper truth',
      letterBank: ['P', 'A', 'R', 'A', 'D', 'O', 'X'],
      targetLength: 7,
    },
    solution: 'PARADOX',
  },

  // ================= GENERAL KNOWLEDGE (6 puzzles) =================
  {
    _id: 'puz-gk-1',
    topicSlug: 'general-knowledge',
    title: 'Chronicle of Communication',
    type: 'sequence',
    difficulty: 'easy',
    points: 45,
    prompt: 'Arrange these historic communication breakthroughs from earliest to most recent.',
    hint: 'Gutenberg’s printing press came centuries before the telegraph.',
    explanation:
      'Movable-type Printing Press (c. 1440) → Electric Telegraph (1837) → Telephone (1876) → World Wide Web (1989).',
    interactiveData: {
      instruction: 'Order from earliest invention (top) to newest (bottom)',
      items: [
        { id: 'gk-tel', label: 'Telephone', detail: 'Voice over wire' },
        { id: 'gk-www', label: 'World Wide Web', detail: 'Hypertext internet' },
        { id: 'gk-print', label: 'Movable-Type Printing Press', detail: 'Gutenberg workshop' },
        { id: 'gk-morse', label: 'Electric Telegraph', detail: 'Morse code pulses' },
      ],
    },
    solution: ['gk-print', 'gk-morse', 'gk-tel', 'gk-www'],
  },
  {
    _id: 'puz-gk-2',
    topicSlug: 'general-knowledge',
    title: 'World Landmarks & Cities',
    type: 'matching',
    difficulty: 'easy',
    points: 45,
    prompt: 'Match each architectural or historical landmark to its home city.',
    hint: 'The Hagia Sophia stands in Istanbul; Angkor Wat is near Siem Reap.',
    explanation:
      'Connecting landmarks to geography builds a mental atlas of world civilizations.',
    interactiveData: {
      leftLabel: 'Landmark',
      rightLabel: 'City',
      pairs: [
        { id: 'lm1', left: 'Hagia Sophia', right: 'Istanbul' },
        { id: 'lm2', left: 'Machu Picchu Region', right: 'Cusco' },
        { id: 'lm3', left: 'Parthenon', right: 'Athens' },
        { id: 'lm4', left: 'Library of Celsus (Ephesus)', right: 'İzmir Province' },
      ],
    },
    solution: {
      lm1: 'Istanbul',
      lm2: 'Cusco',
      lm3: 'Athens',
      lm4: 'İzmir Province',
    },
  },
  {
    _id: 'puz-gk-3',
    topicSlug: 'general-knowledge',
    title: 'Solar System Distance Pattern',
    type: 'pattern',
    difficulty: 'medium',
    points: 60,
    prompt: 'Follow the rocky inner planets outward from the Sun, then the first gas giant: Mercury, Venus, Earth, Mars, ?',
    hint: 'Just beyond the Asteroid Belt lies the largest planet in our solar system.',
    explanation:
      'The four terrestrial rocky planets (Mercury, Venus, Earth, Mars) are followed by Jupiter, the largest gas giant.',
    interactiveData: {
      sequence: ['Mercury', 'Venus', 'Earth', 'Mars', '?'],
      missingIndex: 4,
      visualStyle: 'symbols',
      options: ['Saturn', 'Jupiter', 'Neptune', 'Uranus'],
    },
    solution: 'Jupiter',
  },
  {
    _id: 'puz-gk-4',
    topicSlug: 'general-knowledge',
    title: 'Time Zone Meridian Discovery',
    type: 'discovery',
    difficulty: 'medium',
    points: 70,
    prompt:
      'Earth rotates 360° in 24 hours. Set the rotation degrees per hour and the longitude span of one standard time zone to match Earth’s solar clock.',
    hint: '360° ÷ 24 hours = 15° of longitude per 1-hour time zone.',
    explanation:
      'Because Earth turns 360° in 24 hours, every 15° of longitude corresponds to exactly 1 hour of solar time—the geometric basis for global time zones.',
    interactiveData: {
      labType: 'ratio_mixer',
      goalText: 'Set Earth’s hourly rotation angle and the hours needed for a 90° quarter-turn',
      controls: [
        { key: 'degPerHour', label: 'Degrees per Hour', min: 5, max: 30, step: 5, unit: '°/hr', initial: 10 },
        { key: 'hoursFor90', label: 'Hours for 90° Turn', min: 2, max: 12, step: 1, unit: 'hrs', initial: 4 },
      ],
    },
    solution: { type: 'exact_object', expected: { degPerHour: 15, hoursFor90: 6 } },
  },
  {
    _id: 'puz-gk-5',
    topicSlug: 'general-knowledge',
    title: 'Polymath’s Notebook Cipher',
    type: 'word',
    difficulty: 'medium',
    points: 55,
    prompt: 'Unscramble the ancient astronomical instrument used by navigators to measure star altitudes.',
    hint: 'Also pictured in the General Knowledge illustration!',
    explanation:
      'The astrolabe served medieval astronomers and navigators as a handheld analog calculator for telling time, latitude, and star positions.',
    interactiveData: {
      mode: 'anagram_tiles',
      promptClue: 'Handheld celestial altitude calculator',
      letterBank: ['A', 'S', 'T', 'R', 'O', 'L', 'A', 'B', 'E'],
      targetLength: 9,
    },
    solution: 'ASTROLABE',
  },
  {
    _id: 'puz-gk-6',
    topicSlug: 'general-knowledge',
    title: 'Museum Archive Deduction',
    type: 'logic',
    difficulty: 'hard',
    points: 85,
    prompt: 'Three artifacts—a Compass, a Scroll, and an Amphora—sit in cases 1, 2, and 3. Deduce what is in Case 2.',
    hint: 'If the Scroll is neither in Case 1 nor Case 3, where must it be?',
    explanation:
      'From Clue 1, the Scroll is not in Case 1 or 3, so the Scroll MUST be in Case 2. Clue 2 confirms the Compass is in Case 1, leaving Case 3 for the Amphora.',
    interactiveData: {
      clues: [
        'The Scroll is neither in Case 1 nor Case 3.',
        'The Compass sits immediately to the left of the Scroll.',
        'The Amphora is in an odd-numbered case.',
      ],
      question: 'Which artifact is inside Case 2?',
      options: ['Compass', 'Scroll', 'Amphora', 'None of these'],
    },
    solution: 'Scroll',
  },
];

const SEED_QUIZ_QUESTIONS: QuizQuestionDoc[] = [
  // MATHEMATICS (6 questions)
  {
    _id: 'q-math-1',
    topicSlug: 'mathematics',
    questionType: 'mcq',
    difficulty: 'easy',
    prompt: 'What is the only even prime number?',
    options: ['0', '2', '4', '6'],
    correctAnswer: '2',
    explanation: '2 has exactly two positive divisors (1 and 2). Every other even integer is divisible by 2 and therefore composite.',
    points: 20,
  },
  {
    _id: 'q-math-2',
    topicSlug: 'mathematics',
    questionType: 'true_false',
    difficulty: 'easy',
    prompt: 'The sum of the interior angles of any Euclidean triangle is always 180 degrees.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'On a flat Euclidean plane, parallel-line alternate interior angles prove that any triangle’s angles sum to 180°.',
    points: 20,
  },
  {
    _id: 'q-math-3',
    topicSlug: 'mathematics',
    questionType: 'fill_blank',
    difficulty: 'medium',
    prompt: 'In a right triangle with legs of length 6 and 8, the hypotenuse has length ____.',
    correctAnswer: '10',
    explanation: 'By the Pythagorean theorem, √(6² + 8²) = √(36 + 64) = √100 = 10 (a scaled 3-4-5 triangle).',
    points: 30,
  },
  {
    _id: 'q-math-4',
    topicSlug: 'mathematics',
    questionType: 'mcq',
    difficulty: 'medium',
    prompt: 'What is the value of 2⁰ + 2¹ + 2² + 2³?',
    options: ['14', '15', '16', '17'],
    correctAnswer: '15',
    explanation: '1 + 2 + 4 + 8 = 15, which equals 2⁴ − 1.',
    points: 30,
  },
  {
    _id: 'q-math-5',
    topicSlug: 'mathematics',
    questionType: 'mcq',
    difficulty: 'hard',
    prompt: 'If you roll two fair six-sided dice, what is the probability that their sum equals 7?',
    options: ['1/12', '1/6', '1/9', '5/36'],
    correctAnswer: '1/6',
    explanation: 'There are 6 favorable outcomes—(1,6), (2,5), (3,4), (4,3), (5,2), (6,1)—out of 36 total pairs, so 6/36 = 1/6.',
    points: 40,
  },
  {
    _id: 'q-math-6',
    topicSlug: 'mathematics',
    questionType: 'true_false',
    difficulty: 'hard',
    prompt: 'Multiplying two negative numbers together always produces a negative number.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Two negatives cancel direction on the number line, yielding a positive product (e.g., −3 × −4 = +12).',
    points: 35,
  },

  // SCIENCE (6 questions)
  {
    _id: 'q-sci-1',
    topicSlug: 'science',
    questionType: 'mcq',
    difficulty: 'easy',
    prompt: 'Which gas makes up approximately 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    correctAnswer: 'Nitrogen',
    explanation: 'Earth’s dry air is ~78% nitrogen (N₂), ~21% oxygen (O₂), and ~1% argon and trace gases.',
    points: 20,
  },
  {
    _id: 'q-sci-2',
    topicSlug: 'science',
    questionType: 'true_false',
    difficulty: 'easy',
    prompt: 'Sound waves can travel smoothly through the vacuum of outer space.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Sound is a mechanical pressure wave that requires particles (solid, liquid, or gas) to vibrate and propagate.',
    points: 20,
  },
  {
    _id: 'q-sci-3',
    topicSlug: 'science',
    questionType: 'fill_blank',
    difficulty: 'medium',
    prompt: 'The chemical symbol for Gold on the periodic table is ____.',
    correctAnswer: 'Au',
    explanation: 'Au comes from the Latin word for gold, "aurum".',
    points: 30,
  },
  {
    _id: 'q-sci-4',
    topicSlug: 'science',
    questionType: 'mcq',
    difficulty: 'medium',
    prompt: 'Why does a glass prism split white sunlight into a rainbow spectrum?',
    options: [
      'The glass adds colored dye to light',
      'Different wavelengths refract at slightly different angles',
      'White light turns into sound inside glass',
      'Magnetic fields bend photons',
    ],
    correctAnswer: 'Different wavelengths refract at slightly different angles',
    explanation: 'This phenomenon is called dispersion: shorter violet wavelengths slow down and bend more than longer red wavelengths.',
    points: 30,
  },
  {
    _id: 'q-sci-5',
    topicSlug: 'science',
    questionType: 'mcq',
    difficulty: 'hard',
    prompt: 'If you double the net force on an object while keeping its mass constant, what happens to its acceleration?',
    options: ['It halves', 'It stays the same', 'It doubles', 'It quadruples'],
    correctAnswer: 'It doubles',
    explanation: 'By Newton’s Second Law (F = m·a), acceleration is directly proportional to net force when mass is constant.',
    points: 40,
  },
  {
    _id: 'q-sci-6',
    topicSlug: 'science',
    questionType: 'true_false',
    difficulty: 'medium',
    prompt: 'A solution with a pH of 3 is more acidic than a solution with a pH of 6.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'Lower pH values indicate higher hydrogen ion concentration; pH 3 is 1,000 times more acidic than pH 6.',
    points: 25,
  },

  // COMPUTER SCIENCE (6 questions)
  {
    _id: 'q-cs-1',
    topicSlug: 'computer-science',
    questionType: 'mcq',
    difficulty: 'easy',
    prompt: 'How many bits make up one byte?',
    options: ['4', '8', '16', '32'],
    correctAnswer: '8',
    explanation: 'One byte consists of 8 bits, capable of representing 2⁸ = 256 distinct values (0 to 255).',
    points: 20,
  },
  {
    _id: 'q-cs-2',
    topicSlug: 'computer-science',
    questionType: 'true_false',
    difficulty: 'easy',
    prompt: 'Binary search requires the input array to be sorted beforehand.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'Binary search eliminates half the array by comparing the middle element, which only works if elements are ordered.',
    points: 20,
  },
  {
    _id: 'q-cs-3',
    topicSlug: 'computer-science',
    questionType: 'fill_blank',
    difficulty: 'medium',
    prompt: 'In HTTP, the status code ____ indicates that a requested resource was not found.',
    correctAnswer: '404',
    explanation: '4xx status codes indicate client errors; 404 specifically means Not Found.',
    points: 30,
  },
  {
    _id: 'q-cs-4',
    topicSlug: 'computer-science',
    questionType: 'mcq',
    difficulty: 'medium',
    prompt: 'What is the decimal value of the binary number 1101₂?',
    options: ['11', '12', '13', '14'],
    correctAnswer: '13',
    explanation: '1×8 + 1×4 + 0×2 + 1×1 = 8 + 4 + 1 = 13.',
    points: 30,
  },
  {
    _id: 'q-cs-5',
    topicSlug: 'computer-science',
    questionType: 'mcq',
    difficulty: 'hard',
    prompt: 'At most how many comparisons does binary search need to find an item in a sorted list of 1,024 elements?',
    options: ['10', '32', '128', '512'],
    correctAnswer: '10',
    explanation: 'Since 2¹⁰ = 1,024, halving the search space 10 times narrows 1,024 items down to 1.',
    points: 40,
  },
  {
    _id: 'q-cs-6',
    topicSlug: 'computer-science',
    questionType: 'true_false',
    difficulty: 'hard',
    prompt: 'A Breadth-First Search (BFS) traversal typically uses a Queue rather than a Stack.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'BFS visits nodes level-by-level in FIFO order using a Queue, whereas Depth-First Search uses a Stack.',
    points: 35,
  },

  // LOGICAL REASONING (6 questions)
  {
    _id: 'q-log-1',
    topicSlug: 'logical-reasoning',
    questionType: 'mcq',
    difficulty: 'easy',
    prompt: 'All squares are rectangles. All rectangles have four right angles. Therefore:',
    options: [
      'All rectangles are squares',
      'All squares have four right angles',
      'Some squares have three sides',
      'No rectangles are squares',
    ],
    correctAnswer: 'All squares have four right angles',
    explanation: 'By syllogistic transitivity (A ⊂ B and B ⊂ C implies A ⊂ C), every square inherits the properties of rectangles.',
    points: 20,
  },
  {
    _id: 'q-log-2',
    topicSlug: 'logical-reasoning',
    questionType: 'true_false',
    difficulty: 'easy',
    prompt: 'If "All A are B" is true, then "All B are A" must also be true.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'For example, all cats are mammals, but not all mammals are cats.',
    points: 20,
  },
  {
    _id: 'q-log-3',
    topicSlug: 'logical-reasoning',
    questionType: 'fill_blank',
    difficulty: 'medium',
    prompt: 'A clock shows 3:15. How many degrees is the hour hand past the 3? (Enter a decimal like 7.5)',
    correctAnswer: '7.5',
    explanation: 'The hour hand moves 30° per hour (0.5° per minute). In 15 minutes, it moves 15 × 0.5° = 7.5°.',
    points: 35,
  },
  {
    _id: 'q-log-4',
    topicSlug: 'logical-reasoning',
    questionType: 'mcq',
    difficulty: 'medium',
    prompt: 'In a race, you overtake the person currently in 2nd place. What place are you in now?',
    options: ['1st place', '2nd place', '3rd place', '4th place'],
    correctAnswer: '2nd place',
    explanation: 'If you pass the person in 2nd place, you take their spot—so you are now in 2nd place, behind 1st!',
    points: 25,
  },
  {
    _id: 'q-log-5',
    topicSlug: 'logical-reasoning',
    questionType: 'mcq',
    difficulty: 'hard',
    prompt: 'Three light switches outside a closed room control three bulbs inside. You may flip switches freely, then enter ONCE. How can you identify all 3?',
    options: [
      'Flip one switch and guess the other two',
      'Turn Switch 1 on for 5 mins, turn it off, turn Switch 2 on, then enter and feel bulb heat',
      'Turn all three switches on simultaneously',
      'It is impossible in one visit',
    ],
    correctAnswer:
      'Turn Switch 1 on for 5 mins, turn it off, turn Switch 2 on, then enter and feel bulb heat',
    explanation:
      'Using two physical signals (light + heat): the lit bulb is Switch 2, the warm unlit bulb is Switch 1, and the cold unlit bulb is Switch 3.',
    points: 40,
  },
  {
    _id: 'q-log-6',
    topicSlug: 'logical-reasoning',
    questionType: 'true_false',
    difficulty: 'medium',
    prompt: 'The contrapositive of "If it snows, the road is slippery" is "If the road is not slippery, it did not snow."',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'A conditional statement (P → Q) is always logically equivalent to its contrapositive (¬Q → ¬P).',
    points: 30,
  },

  // GENERAL KNOWLEDGE (6 questions)
  {
    _id: 'q-gk-1',
    topicSlug: 'general-knowledge',
    questionType: 'mcq',
    difficulty: 'easy',
    prompt: 'Which river flows through the most countries in the world?',
    options: ['Amazon', 'Nile', 'Danube', 'Yangtze'],
    correctAnswer: 'Danube',
    explanation: 'The Danube flows through or borders 10 European countries—more than any other river on Earth.',
    points: 20,
  },
  {
    _id: 'q-gk-2',
    topicSlug: 'general-knowledge',
    questionType: 'true_false',
    difficulty: 'easy',
    prompt: 'Mount Everest is located in the Andes mountain range.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Mount Everest is in the Himalayas on the border of Nepal and Tibet; the Andes run along South America.',
    points: 20,
  },
  {
    _id: 'q-gk-3',
    topicSlug: 'general-knowledge',
    questionType: 'fill_blank',
    difficulty: 'medium',
    prompt: 'The imaginary 0° longitude line passing through Greenwich, London is called the ____ Meridian.',
    correctAnswer: 'Prime',
    explanation: 'The Prime Meridian (0° longitude) serves as the global reference for Coordinated Universal Time (UTC).',
    points: 30,
  },
  {
    _id: 'q-gk-4',
    topicSlug: 'general-knowledge',
    questionType: 'mcq',
    difficulty: 'medium',
    prompt: 'Who wrote the 1843 notes containing the first published algorithm intended for a computing machine?',
    options: ['Grace Hopper', 'Ada Lovelace', 'Alan Turing', 'Charles Babbage'],
    correctAnswer: 'Ada Lovelace',
    explanation: 'Ada Lovelace authored Note G for Charles Babbage’s Analytical Engine, calculating Bernoulli numbers.',
    points: 30,
  },
  {
    _id: 'q-gk-5',
    topicSlug: 'general-knowledge',
    questionType: 'mcq',
    difficulty: 'hard',
    prompt: 'Which ancient library in Egypt became one of the greatest centers of scholarship in the classical world?',
    options: ['Library of Nineveh', 'Library of Alexandria', 'Library of Pergamum', 'House of Wisdom'],
    correctAnswer: 'Library of Alexandria',
    explanation: 'Founded under the Ptolemaic dynasty, the Library of Alexandria housed hundreds of thousands of scrolls.',
    points: 35,
  },
  {
    _id: 'q-gk-6',
    topicSlug: 'general-knowledge',
    questionType: 'true_false',
    difficulty: 'medium',
    prompt: 'Every timezone around the world differs from UTC by an exact whole number of hours.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Several regions use 30- or 45-minute offsets, such as India Standard Time (UTC+5:30) and Nepal Time (UTC+5:45).',
    points: 30,
  },
];

const SEED_ACHIEVEMENTS: AchievementDoc[] = [
  {
    _id: 'ach-1',
    slug: 'first-discovery',
    title: 'First Discovery',
    description: 'Complete your very first interactive puzzle.',
    category: 'puzzle',
    icon: 'Compass',
    xpBonus: 50,
    criteriaType: 'puzzles_completed',
    criteriaTarget: 1,
  },
  {
    _id: 'ach-2',
    slug: 'curious-mind',
    title: 'Curious Mind',
    description: 'Solve 5 interactive puzzles across any category.',
    category: 'puzzle',
    icon: 'Sparkles',
    xpBonus: 100,
    criteriaType: 'puzzles_completed',
    criteriaTarget: 5,
  },
  {
    _id: 'ach-3',
    slug: 'brain-explorer',
    title: 'Brain Explorer',
    description: 'Complete 20 interactive puzzles through active play.',
    category: 'puzzle',
    icon: 'Brain',
    xpBonus: 300,
    criteriaType: 'puzzles_completed',
    criteriaTarget: 20,
  },
  {
    _id: 'ach-4',
    slug: 'pattern-detective',
    title: 'Pattern Detective',
    description: 'Complete 10 pattern recognition puzzles.',
    category: 'puzzle',
    icon: 'Grid',
    xpBonus: 200,
    criteriaType: 'pattern_puzzles',
    criteriaTarget: 10,
  },
  {
    _id: 'ach-5',
    slug: 'quiz-starter',
    title: 'Arena Challenger',
    description: 'Finish your first topic quiz in the Quiz Arena.',
    category: 'quiz',
    icon: 'CheckCircle2',
    xpBonus: 50,
    criteriaType: 'quizzes_completed',
    criteriaTarget: 1,
  },
  {
    _id: 'ach-6',
    slug: 'quiz-master',
    title: 'Quiz Master',
    description: 'Score 100% accuracy on any full quiz.',
    category: 'quiz',
    icon: 'Award',
    xpBonus: 200,
    criteriaType: 'perfect_quiz',
    criteriaTarget: 1,
  },
  {
    _id: 'ach-7',
    slug: 'streak-3',
    title: 'Three-Day Spark',
    description: 'Keep your daily learning loop alive for 3 consecutive days.',
    category: 'streak',
    icon: 'Flame',
    xpBonus: 75,
    criteriaType: 'streak_days',
    criteriaTarget: 3,
  },
  {
    _id: 'ach-8',
    slug: 'consistent-learner',
    title: 'Consistent Learner',
    description: 'Maintain a 7-day learning streak.',
    category: 'streak',
    icon: 'Flame',
    xpBonus: 200,
    criteriaType: 'streak_days',
    criteriaTarget: 7,
  },
  {
    _id: 'ach-9',
    slug: 'streak-14',
    title: 'Fortnight Explorer',
    description: 'Maintain a 14-day consecutive learning streak.',
    category: 'streak',
    icon: 'Calendar',
    xpBonus: 400,
    criteriaType: 'streak_days',
    criteriaTarget: 14,
  },
  {
    _id: 'ach-10',
    slug: 'streak-30',
    title: 'Monthly Habit Master',
    description: 'Reach a 30-day uninterrupted learning streak.',
    category: 'streak',
    icon: 'Crown',
    xpBonus: 1000,
    criteriaType: 'streak_days',
    criteriaTarget: 30,
  },
  {
    _id: 'ach-11',
    slug: 'polymath',
    title: 'Curiosity Polymath',
    description: 'Solve at least one puzzle in all 5 learning categories.',
    category: 'exploration',
    icon: 'Layers',
    xpBonus: 250,
    criteriaType: 'topics_explored',
    criteriaTarget: 5,
  },
  {
    _id: 'ach-12',
    slug: 'daily-champion',
    title: 'Daily Loop Champion',
    description: 'Complete a featured Daily Challenge puzzle.',
    category: 'exploration',
    icon: 'Zap',
    xpBonus: 100,
    criteriaType: 'daily_challenge',
    criteriaTarget: 1,
  },
];

export async function ensureSeededDatabase(db: DatabaseCollections): Promise<void> {
  const topicCount = await db.topics.countDocuments();
  if (topicCount === 0) {
    await db.topics.insertMany(SEED_TOPICS);
  }

  const puzzleCount = await db.puzzles.countDocuments();
  if (puzzleCount === 0) {
    await db.puzzles.insertMany(SEED_PUZZLES);
  }

  const quizCount = await db.quizQuestions.countDocuments();
  if (quizCount === 0) {
    await db.quizQuestions.insertMany(SEED_QUIZ_QUESTIONS);
  }

  const achCount = await db.achievements.countDocuments();
  if (achCount === 0) {
    await db.achievements.insertMany(SEED_ACHIEVEMENTS);
  }

  await ensureDemoUser(db);
}

export async function ensureDemoUser(db: DatabaseCollections): Promise<UserDoc> {
  const existing = await db.users.findOne({ email: DEMO_USER_EMAIL });
  if (existing) return existing;

  const userId = 'demo-student-maya-lin';
  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const yesterdayKey = getPreviousDateKey(todayKey, 1);

  const demoUser: UserDoc = {
    _id: userId,
    name: 'Maya Lin',
    email: DEMO_USER_EMAIL,
    passwordHash: hashPassword(DEMO_USER_PASSWORD),
    role: 'student',
    avatarColor: '#5B4FE9',
    bio: 'Curious builder exploring patterns in math, circuits, and deductive puzzles.',
    gradeLevel: 'Undergraduate · STEM',
    dailyGoalMinutes: 20,
    isDemo: true,
    createdAt: new Date(now.getTime() - 18 * 86400000).toISOString(),
  };
  await db.users.insertOne(demoUser);

  // Seed 7 solved puzzles across 4 categories (leaving 1 category or daily challenge ready for demo!)
  const demoSolvedPuzzles: Array<{ puzId: string; daysAgo: number; usedHint: boolean }> = [
    { puzId: 'puz-math-1', daysAgo: 6, usedHint: false },
    { puzId: 'puz-sci-3', daysAgo: 5, usedHint: false },
    { puzId: 'puz-cs-1', daysAgo: 4, usedHint: false },
    { puzId: 'puz-log-2', daysAgo: 3, usedHint: false },
    { puzId: 'puz-cs-3', daysAgo: 2, usedHint: true },
    { puzId: 'puz-sci-5', daysAgo: 2, usedHint: false },
    { puzId: 'puz-math-4', daysAgo: 1, usedHint: false },
  ];

  const puzzleMap = new Map(SEED_PUZZLES.map((p) => [p._id, p]));
  const puzzleAttempts: PuzzleAttemptDoc[] = [];

  for (const item of demoSolvedPuzzles) {
    const puz = puzzleMap.get(item.puzId);
    if (!puz) continue;
    const dKey = getPreviousDateKey(todayKey, item.daysAgo);
    puzzleAttempts.push({
      _id: crypto.randomUUID(),
      userId,
      puzzleId: puz._id,
      topicSlug: puz.topicSlug,
      puzzleType: puz.type,
      difficulty: puz.difficulty,
      attemptsCount: 1,
      solved: true,
      usedHint: item.usedHint,
      pointsEarned: puz.points,
      submittedAnswer: puz.solution,
      completedAt: `${dKey}T16:20:00.000Z`,
      dateKey: dKey,
    });
  }
  await db.puzzleAttempts.insertMany(puzzleAttempts);

  // Seed 4 completed quizzes across categories
  const demoQuizzes: QuizAttemptDoc[] = [
    {
      _id: crypto.randomUUID(),
      userId,
      topicSlug: 'mathematics',
      difficulty: 'all',
      totalQuestions: 4,
      correctCount: 4,
      scorePercent: 100,
      pointsEarned: 110,
      timeSpentSeconds: 92,
      timedMode: true,
      answers: [],
      completedAt: `${getPreviousDateKey(todayKey, 5)}T18:10:00.000Z`,
      dateKey: getPreviousDateKey(todayKey, 5),
    },
    {
      _id: crypto.randomUUID(),
      userId,
      topicSlug: 'science',
      difficulty: 'all',
      totalQuestions: 4,
      correctCount: 3,
      scorePercent: 75,
      pointsEarned: 75,
      timeSpentSeconds: 115,
      timedMode: false,
      answers: [],
      completedAt: `${getPreviousDateKey(todayKey, 3)}T19:05:00.000Z`,
      dateKey: getPreviousDateKey(todayKey, 3),
    },
    {
      _id: crypto.randomUUID(),
      userId,
      topicSlug: 'computer-science',
      difficulty: 'all',
      totalQuestions: 4,
      correctCount: 4,
      scorePercent: 100,
      pointsEarned: 120,
      timeSpentSeconds: 88,
      timedMode: true,
      answers: [],
      completedAt: `${getPreviousDateKey(todayKey, 2)}T17:40:00.000Z`,
      dateKey: getPreviousDateKey(todayKey, 2),
    },
    {
      _id: crypto.randomUUID(),
      userId,
      topicSlug: 'logical-reasoning',
      difficulty: 'all',
      totalQuestions: 4,
      correctCount: 3,
      scorePercent: 75,
      pointsEarned: 80,
      timeSpentSeconds: 104,
      timedMode: false,
      answers: [],
      completedAt: `${yesterdayKey}T20:15:00.000Z`,
      dateKey: yesterdayKey,
    },
  ];
  await db.quizAttempts.insertMany(demoQuizzes);

  // Seed 14-day activity history with a 6-day consecutive streak ending yesterday
  // So solving 1 puzzle/quiz today jumps Maya to a 7-day milestone celebration!
  const dailyDocs: DailyActivityDoc[] = [
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 12),
      puzzlesSolved: 1,
      quizzesTaken: 0,
      pointsEarned: 50,
      minutesLearned: 12,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Warmup Discovery',
          topicSlug: 'general-knowledge',
          points: 50,
          timestamp: `${getPreviousDateKey(todayKey, 12)}T15:00:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 10),
      puzzlesSolved: 1,
      quizzesTaken: 1,
      pointsEarned: 95,
      minutesLearned: 18,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'quiz',
          title: 'General Knowledge Sprint',
          topicSlug: 'general-knowledge',
          points: 95,
          timestamp: `${getPreviousDateKey(todayKey, 10)}T16:10:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 6),
      puzzlesSolved: 1,
      quizzesTaken: 0,
      pointsEarned: 40,
      minutesLearned: 14,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Pascal’s Diagonal Pulse',
          topicSlug: 'mathematics',
          points: 40,
          timestamp: `${getPreviousDateKey(todayKey, 6)}T16:20:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 5),
      puzzlesSolved: 1,
      quizzesTaken: 1,
      pointsEarned: 160,
      minutesLearned: 24,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'quiz',
          title: 'Mathematics Quiz (100%)',
          topicSlug: 'mathematics',
          points: 110,
          timestamp: `${getPreviousDateKey(todayKey, 5)}T18:10:00.000Z`,
        },
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Cellular Organelle Pairs',
          topicSlug: 'science',
          points: 50,
          timestamp: `${getPreviousDateKey(todayKey, 5)}T16:20:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 4),
      puzzlesSolved: 1,
      quizzesTaken: 0,
      pointsEarned: 130,
      minutesLearned: 15,
      dailyChallengeCompleted: true,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Binary Bit-Switch Builder',
          topicSlug: 'computer-science',
          points: 55,
          timestamp: `${getPreviousDateKey(todayKey, 4)}T16:20:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 3),
      puzzlesSolved: 1,
      quizzesTaken: 1,
      pointsEarned: 120,
      minutesLearned: 22,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'quiz',
          title: 'Science Quiz (75%)',
          topicSlug: 'science',
          points: 75,
          timestamp: `${getPreviousDateKey(todayKey, 3)}T19:05:00.000Z`,
        },
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Rotational Matrix Pattern',
          topicSlug: 'logical-reasoning',
          points: 45,
          timestamp: `${getPreviousDateKey(todayKey, 3)}T16:20:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: getPreviousDateKey(todayKey, 2),
      puzzlesSolved: 2,
      quizzesTaken: 1,
      pointsEarned: 225,
      minutesLearned: 28,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'quiz',
          title: 'Computer Science Quiz (100%)',
          topicSlug: 'computer-science',
          points: 120,
          timestamp: `${getPreviousDateKey(todayKey, 2)}T17:40:00.000Z`,
        },
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Spectrum Splitter Word',
          topicSlug: 'science',
          points: 45,
          timestamp: `${getPreviousDateKey(todayKey, 2)}T16:20:00.000Z`,
        },
      ],
    },
    {
      _id: crypto.randomUUID(),
      userId,
      dateKey: yesterdayKey,
      puzzlesSolved: 1,
      quizzesTaken: 1,
      pointsEarned: 130,
      minutesLearned: 21,
      dailyChallengeCompleted: false,
      activities: [
        {
          id: crypto.randomUUID(),
          kind: 'quiz',
          title: 'Logical Reasoning Quiz (75%)',
          topicSlug: 'logical-reasoning',
          points: 80,
          timestamp: `${yesterdayKey}T20:15:00.000Z`,
        },
        {
          id: crypto.randomUUID(),
          kind: 'puzzle',
          title: 'Geometric Ratio Matcher',
          topicSlug: 'mathematics',
          points: 50,
          timestamp: `${yesterdayKey}T16:20:00.000Z`,
        },
      ],
    },
  ];
  await db.dailyActivity.insertMany(dailyDocs);

  // Unlock initial badges for Maya (leaving Consistent Learner 7-day, Polymath, etc. ready to earn!)
  const unlockedBadges: UserAchievementDoc[] = [
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'first-discovery',
      unlockedAt: `${getPreviousDateKey(todayKey, 6)}T16:20:00.000Z`,
    },
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'curious-mind',
      unlockedAt: `${getPreviousDateKey(todayKey, 2)}T16:25:00.000Z`,
    },
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'quiz-starter',
      unlockedAt: `${getPreviousDateKey(todayKey, 5)}T18:10:00.000Z`,
    },
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'quiz-master',
      unlockedAt: `${getPreviousDateKey(todayKey, 5)}T18:10:00.000Z`,
    },
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'streak-3',
      unlockedAt: `${getPreviousDateKey(todayKey, 4)}T16:20:00.000Z`,
    },
    {
      _id: crypto.randomUUID(),
      userId,
      achievementSlug: 'daily-champion',
      unlockedAt: `${getPreviousDateKey(todayKey, 4)}T16:20:00.000Z`,
    },
  ];
  await db.userAchievements.insertMany(unlockedBadges);

  const totalXp = 1050;
  const levelInfo = computeLevelFromXp(totalXp);

  const demoProgress: UserProgressDoc = {
    _id: crypto.randomUUID(),
    userId,
    totalPoints: 1050,
    xp: totalXp,
    level: levelInfo.level,
    currentStreak: 6,
    longestStreak: 6,
    lastActiveDate: yesterdayKey,
    puzzlesCompleted: 7,
    quizzesCompleted: 4,
    perfectQuizzes: 2,
    patternPuzzlesCompleted: 3,
    streakMilestonesClaimed: [3],
    weeklyChallengeTarget: 5,
    updatedAt: `${yesterdayKey}T20:15:00.000Z`,
  };
  await db.userProgress.insertOne(demoProgress);

  return demoUser;
}
