// Generated data; do not edit by hand. Public skills come from the approved prototype.
// Authors, ratings, «tasks» and «in_your_agents» are illustrative; the backend does not supply the latter three.
export const SKILLS = [
  {
    id: 100027,
    name: 'html-to-pptx-converter',
    description:
      'Converts HTML presentations into PowerPoint PPTX format. Parses HTML content to extract slide information, preserves formatting and styling, handles embedded images and media, and generates valid PPTX files. Useful for converting web-based presentations, HTML slide decks, or web content into standard PowerPoint format for sharing and editing.',
    category: 'Epam',
    authors: [
      {
        id: 22,
        name: 'Marco Rossi',
        avatar: '',
      },
    ],
    created: '2026-10-20',
    likes: 1,
    is_liked: false,
    rating: {
      average: 4.5,
      count: 4,
    },
    versions: ['v1.0'],
    default_version: 'v1.0',
    instructions:
      '# HTML to PPTX Converter Skill\n\n## Overview\nThis skill converts HTML presentations into PowerPoint PPTX format while maintaining structure, styling, and media elements.\n\n## Input Processing\n- Accept HTML content as input (full document or slide-specific markup)\n- Identify slide boundaries using common patterns: `<section>`, `<div class="slide">`, `<article>`, or explicit slide delimiters\n- Parse HTML structure to extract text, headings, lists, and nested content\n\n## Content Extraction\n- **Text & Headings**: Extract and map HTML heading levels (h1-h6) to appropriate slide title and content hierarchy',
    tasks: ['Make a presentation'],
    in_your_agents: [],
  },
  {
    id: 100011,
    name: 'test-cases-optimizer',
    description:
      'Analyzes, structures, and optimizes test cases using a standardized format with Identification, Context, Execution, and Expected Results sections.',
    category: 'Quality Assurance',
    authors: [
      {
        id: 22,
        name: 'Marco Rossi',
        avatar: '',
      },
    ],
    created: '2026-09-02',
    likes: 0,
    is_liked: false,
    rating: {
      average: 3.5,
      count: 2,
    },
    versions: ['v1.0'],
    default_version: 'v1.0',
    instructions:
      '# Skill: Test Cases Optimizer\n\n## When to use\nTrigger this skill when a user provides test cases that need to be structured, reviewed, or optimized. Signal phrases: "organize these test cases", "structure this test case", "review my test cases", "convert to standard format", "improve these test cases". Use this skill to ensure test cases follow a consistent, professional structure.\n\n## What you need from the user\nRaw test case content in any format (pasted inline, as a list, from a document, or as an attached file). The test cases can be unstructured, partially formatted, or informal — you will standardize them.\n\n## Steps\n\n1.',
    tasks: ['Write test cases'],
    in_your_agents: [],
  },
  {
    id: 100010,
    name: 'product-strategy-builder',
    description:
      'Creates a self-contained interactive product strategy HTML document with research-backed market analysis, JTBD, personas, competitor mapping, roadmap, metrics, strategic options, and clearly separated primary vs AI-generated insights. Designed for building a structured strategy doc with sidebar navigation and source-dated evidence.',
    category: 'Project Management',
    authors: [
      {
        id: 23,
        name: 'Priya Nair',
        avatar: '',
      },
    ],
    created: '2026-08-15',
    likes: 0,
    is_liked: false,
    rating: {
      average: 3.5,
      count: 2,
    },
    versions: ['v1.0'],
    default_version: 'v1.0',
    instructions:
      '## When to use\nTrigger on: "product strategy", "strategy doc", "market/competitive analysis", "CJM", "personas", "roadmap", "product vision" — or Russian equivalents. Produces a single interactive HTML document with sidebar navigation. Default language: Russian.\n\n## What you need from the user\nAsk all at once: (1) product name/description/platform, (2) target markets, (3) user segments/niches, (4) strategy horizon (6/12/18 mo), (5) existing research or observations, (6) known competitors, (7) document language.\n\n## Steps\n\n1. **Collect inputs.** One message. Do not start research until answered.\n\n2. **Research every section.** Tag every data point `(Source, month year)`.',
    tasks: ['Plan a product'],
    in_your_agents: [],
  },
  {
    id: 100003,
    name: 'creating-a-bug-report',
    description:
      'Transforms reproduction details into clear, structured, and reproducible bug reports for QA and engineering teams.',
    category: 'Quality Assurance',
    authors: [
      {
        id: 24,
        name: 'Tom Becker',
        avatar: '',
      },
    ],
    created: '2026-08-11',
    likes: 0,
    is_liked: false,
    rating: {
      average: 3.7,
      count: 2,
    },
    versions: ['v1.0', 'v2'],
    default_version: 'v2',
    instructions:
      'Create a polished bug report from the user\'s findings. Always use the structure below and keep the report concise, specific, and reproducible.\n\n## Core rules\n- Use objective language and describe symptoms only; do not speculate about root cause.\n- Include every mandatory section unless clearly marked optional.\n- If information is missing, make the omission explicit with "Not provided" rather than inventing details.\n- Keep steps minimal, atomic, and in the correct order.\n- Use the user’s exact error text, labels, and values when available.\n- If multiple issues are described, separate them into distinct bug reports.\n\n---\n\n## Title',
    tasks: ['Report a bug'],
    in_your_agents: [
      {
        id: 3,
        name: 'Copy Reviewer',
      },
    ],
  },
  {
    id: 100002,
    name: 'performance-review-drafter',
    description:
      'Drafts evidence-based performance reviews using the EPAM Unified Scale from 0.0 to 4.0. Analyzes meeting transcripts, self-evaluations, expectations, project feedback, and prior reviews to suggest project and overall marks, identify gaps and risks, document STAR evidence, and create a structured development plan. Produces a detailed review.md and a concise summary.md in English while preserving expectation wording and clearly flagging items for RM confirmation.',
    category: 'Project Management',
    authors: [
      {
        id: 23,
        name: 'Priya Nair',
        avatar: '',
      },
    ],
    created: '2026-08-10',
    likes: 0,
    is_liked: false,
    rating: {
      average: 0,
      count: 0,
    },
    versions: ['v1.0'],
    default_version: 'v1.0',
    instructions:
      '## When to use\nTrigger when an RM or HR manager provides a meeting transcript and/or self-evaluation and asks for a performance review draft. Uses the EPAM Unified Scale (0.0–4.0). Not for compensation letters, promotion packets, or general feedback writing.\n\n## What you need from the user\n**Required:** Transcript (any language) or self-evaluation with marks and comments.\n**Recommended:** Expectations list for this cycle, project mark+comment, title (A1–B2), role, project, location, period, RM name.\n**Optional:** Prior review.\n\n## Steps\n\n1. **Ingest.** Accept input in any language; all output is English. Non-English quotes → italics + `[gloss]` + ~timestamp.\n\n2.',
    tasks: ['Write a performance review'],
    in_your_agents: [],
  },
  {
    id: 100001,
    name: 'epam-presentation-brander',
    description:
      'Applies EPAM branding to an uploaded PowerPoint deck by transplanting the official EPAM light or dark theme, masters, and layouts while preserving the original slide content, media, charts, tables, notes, and animations. Outputs a validated, EPAM-styled .pptx ready for delivery.',
    category: 'Knowledge & Documentation',
    authors: [
      {
        id: 23,
        name: 'Priya Nair',
        avatar: '',
      },
    ],
    created: '2026-08-10',
    likes: 1,
    is_liked: true,
    rating: {
      average: 4.7,
      count: 3,
    },
    versions: ['v1.0'],
    default_version: 'v1.0',
    instructions:
      '## When to use\nTrigger when the user asks to rebrand, convert, or apply EPAM branding to a PowerPoint file. Signal phrases: "EPAM branding", "brand this deck", "convert to EPAM style", "apply EPAM template", "EPAM light/dark mode". Do NOT use for general PPTX editing — use the pptx skill for that.\n\n## What you need from the user\n- Source `.pptx` file (uploaded or path provided)\n- Theme choice: **Light** or **Dark** mode\n\n## Steps\n\n1. **Confirm inputs.** If either is missing, ask for both in one message before proceeding.\n\n2. **Download the EPAM template** for the chosen theme using `mcp__workspace__bash` with `curl`:',
    tasks: ['Make a presentation'],
    in_your_agents: [],
  },
];
