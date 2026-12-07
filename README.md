# BriefReady

**Turn vague client requests into honest, evidence-backed project briefs—without hallucinating details.**

Freelancers and agencies constantly receive ambiguous messages like *"Build a modern website quickly."* Traditional AI tools often guess missing details, creating scope creep before a project even begins. **BriefReady** enforces a strict **never-invent rule**: only explicitly stated facts enter the brief, vague wording is flagged, and missing decisions stay clearly marked as **"To be confirmed."**

---

## Key Features

* **Evidence-Backed Split View:** Displays the original client message on the left with inline highlights (**Confirmed** vs. **Unclear**) alongside structured status cards on the right.
* **Request Clarity Meter:** Visual breakdown of Confirmed facts, Unclear wording, and Missing decisions at a glance.
* **Zero-Hallucination Draft Brief:** Generates an editable project brief strictly from confirmed details—unconfirmed scope is never assumed.
* **Deliverables Checklist:** Interactive checklist built exclusively from confirmed deliverables.
* **Prioritised Client Questions:** Automatically ranks follow-up questions into **High**, **Medium**, and **Low** priority, explaining *why* each question is being asked.
* **10 One-Click Sample Requests:** Built-in real-world presets covering vague, partial, and edge-case client messages for instant testing.
* **Multi-Format Exports:** One-click copy for Brief, Checklist, and Questions, plus **Save PDF**, **Export `.txt`**, and **Export `.md`**.
* **Light & Dark Mode:** Clean, responsive interface built for desktop and mobile.
* **100% Browser-Based:** Runs locally with a deterministic rule engine—no API keys or external backend required.

---

## Tech Stack

* **Frontend:** React + TypeScript
* **Build Tool:** Vite
* **Styling:** Tailwind CSS v4

---

## Getting Started

Make sure you have **Node.js** installed, then run:

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd BriefReady

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
