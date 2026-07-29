# 🚀 Smart Issue Routing System

An AI-powered enterprise field service platform that automates maintenance issue triage, intelligent technician dispatching, and real-time SLA breach monitoring.

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│          Store Register / User          │
└────────────────────┬────────────────────┘
                     │ (Files Natural Text Issue)
                     ▼
┌─────────────────────────────────────────┐
│         Next.js API Controller          │
└────────────────────┬────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│           AI ORCHESTRATOR (LangGraph Pipeline)          │
├─────────────────────────────────────────────────────────┤
│ 1. Classification Agent → Categorize + Set Priority     │
│ 2. SLA Engine → Calculate Deadline                      │
│ 3. Availability Agent → Filter by Skills + Capacity     │
│ 4. Routing Agent → Multi-Factor Score + Assign          │
│ 5. Escalation Agent → Monitor SLA Breaches              │
└─────────────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────┐
│       PostgreSQL (Prisma ORM)           │
└─────────────────────────────────────────┘
```

## ✨ Features

- **AI-Powered Classification**: LangGraph + Gemini/OpenAI to parse natural language complaints into structured tickets
- **Multi-Factor Routing**: Score technicians by skill match, Haversine distance, capacity, and workload
- **Real-Time SLA Monitoring**: Automated deadline tracking and supervisor escalation
- **Role-Based Access Control**: 4 user personas (Admin, Moderator, Store Register, Service Provider)
- **Enterprise Database**: PostgreSQL with Prisma ORM, atomic transactions, and audit trails

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js 13, React 18, TypeScript, Tailwind CSS |
| AI Agents | LangChain, LangGraph, Google Gemini API |
| Database | PostgreSQL, Prisma ORM |
| Auth | NextAuth.js, JWT, bcrypt |
| UI Components | Radix UI, Lucide Icons, Recharts |

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database
- Google AI API key (or OpenAI API key)

### Installation

```bash
# Clone the repository
git clone https://github.com/vishalkumar-ai25/smart-issue-routing-system.git
cd smart-issue-routing-system

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your database URL and API keys

# Set up the database
npm run db:generate
npm run db:push
npm run db:seed

# Start development server
npm run dev
```

Visit `http://localhost:3000`

## 📁 Project Structure

```
├── app/                    # Next.js App Router pages
│   ├── api/               # API route handlers
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── lib/
│   ├── ai/
│   │   ├── agents/        # Individual AI agents
│   │   │   ├── classification-agent.ts
│   │   │   ├── availability-agent.ts
│   │   │   ├── routing-agent.ts
│   │   │   └── escalation-agent.ts
│   │   └── orchestrator.ts  # Main AI pipeline
│   ├── auth.ts            # Authentication utilities
│   ├── prisma.ts          # Prisma client singleton
│   └── utils.ts           # Shared utilities
├── prisma/
│   └── schema.prisma      # Database schema
├── types/                 # TypeScript type definitions
└── components/            # Reusable React components
```

## 📄 License

MIT
