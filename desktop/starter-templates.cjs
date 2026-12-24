// SPDX-License-Identifier: AGPL-3.0-only
// Starter Template Gallery for KovynOffice Home Screen.
'use strict';

const STARTER_TEMPLATES = [
  {
    id: 'ats-tech-resume',
    title: 'ATS-Friendly Tech Resume',
    category: 'Writer',
    format: 'md',
    description: 'Clean single-column Swiss-grid engineering resume optimized for ATS parsing.',
    accent: '#4F46E5',
    content: `# Your Full Name
City, Country | email@example.com | github.com/username | linkedin.com/in/username

## Summary
Results-driven software engineer specializing in distributed systems, desktop tooling, and high-reliability web applications.

## Experience
### Senior Software Engineer — Company Name (2024 – Present)
- Architected low-latency document pipelines reducing processing time by 42%.
- Led cross-platform Electron/WebAssembly migration across Windows, macOS, and Linux.

### Software Engineer — Previous Company (2021 – 2024)
- Built automated test suites achieving 94% coverage across critical backend APIs.

## Technical Skills
- **Languages:** TypeScript, Python, C++, Rust, SQL
- **Infrastructure:** Docker, Linux, GitHub Actions, PostgreSQL, Redis

## Education
B.S. in Computer Science — University Name (2021)
`
  },
  {
    id: 'ieee-tech-report',
    title: 'IEEE-Style Technical Report',
    category: 'Writer',
    format: 'tex',
    description: 'Academic technical paper layout with abstract, methodology, equations, and results.',
    accent: '#0F172A',
    content: `\\documentclass[10pt,twocolumn]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath,amssymb,booktabs}
\\title{Technical Report Title: System Architecture and Evaluation}
\\author{Praneeth Reddy}
\\begin{document}
\\maketitle
\\begin{abstract}
Concise summary of the problem statement, methodology, experimental results, and key conclusions.
\\end{abstract}
\\section{Introduction}
Describe context, motivation, and primary contributions.
\\section{Methodology}
Define the mathematical model:
\\begin{equation}
  \\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell(f_\\theta(x_i), y_i)
\\end{equation}
\\section{Results}
Summarize empirical latency, accuracy, and resource utilization metrics.
\\section{Conclusion}
State findings and future work.
\\end{document}
`
  },
  {
    id: 'monthly-budget',
    title: 'Monthly Budget & Expense Tracker',
    category: 'Sheets',
    format: 'csv',
    description: 'Ready-to-profile budget tracker with categories, planned vs. actual, and variance.',
    accent: '#059669',
    content: `Category,Item,Planned,Actual,Variance,Notes
Income,Primary Salary,5000,5000,0,Net monthly
Housing,Rent / Mortgage,1500,1500,0,Fixed
Utilities,Electricity & Internet,180,165,-15,Under budget
Groceries,Monthly Food,550,520,-30,Home cooking
Transport,Fuel / Transit,220,245,25,Extra commute
Savings,Emergency Fund,1000,1000,0,Automated transfer
Investments,Index Funds,800,800,0,Long-term
`
  },
  {
    id: 'project-dashboard',
    title: 'Project Data Dashboard',
    category: 'Sheets',
    format: 'json',
    description: 'Structured JSON KPI dataset ready to convert directly into spreadsheet charts.',
    accent: '#0EA5E9',
    content: JSON.stringify([
      { sprint: 'Sprint 1', plannedPoints: 40, completedPoints: 38, bugsOpened: 5, bugsClosed: 4 },
      { sprint: 'Sprint 2', plannedPoints: 45, completedPoints: 44, bugsOpened: 3, bugsClosed: 5 },
      { sprint: 'Sprint 3', plannedPoints: 42, completedPoints: 42, bugsOpened: 4, bugsClosed: 4 },
      { sprint: 'Sprint 4', plannedPoints: 50, completedPoints: 48, bugsOpened: 2, bugsClosed: 3 }
    ], null, 2)
  },
  {
    id: 'minimalist-pitch-deck',
    title: 'Minimalist Pitch Deck',
    category: 'Slides',
    format: 'md',
    description: '10-slide European-minimalist startup pitch outline with speaker notes.',
    accent: '#D97706',
    content: `# Slide 1 — KovynOffice
Private, offline-first productivity for modern teams.
*Notes:* Open with the privacy pain point of cloud-locked suites.

---
# Slide 2 — The Problem
Subscriptions, telemetry, and sluggish browser-only editors.

---
# Slide 3 — The Solution
Native-speed desktop and self-hosted editing with local-first AI.

---
# Slide 4 — Key Differentiators
- Zero mandatory cloud or telemetry
- Local Ollama / LM Studio AI integration
- Built-in version snapshots, diff, and sanitizer

---
# Slide 5 — Ask & Next Steps
Roadmap milestones, open-source community, and pilot deployments.
`
  }
];

function listTemplates() {
  return STARTER_TEMPLATES.map(({ content, ...meta }) => meta);
}

function getTemplate(id) {
  return STARTER_TEMPLATES.find(t => t.id === id) || null;
}

module.exports = { STARTER_TEMPLATES, listTemplates, getTemplate };
