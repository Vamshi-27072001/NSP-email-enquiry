# NSP Customer Service — Email AI Workflow

Automated Gmail inbox handler for NSP Cases (UK flight case manufacturer).
Reads inbound customer enquiries, generates AI replies using a Google Sheets knowledge base, and logs everything to Supabase.

**n8n Workflow ID:** `YOUR_WORKFLOW_ID`
**n8n Instance:** `https://YOUR_N8N_INSTANCE.app.n8n.cloud`
**Status:** Active

---

## Workflow Overview

```
Gmail Trigger (every 1 min, UNREAD)
  └─► Get Full Message with Attachments
        └─► Check for Attachments (IF node)
              ├─► [YES — has attachment_* binary]
              │     └─► Analyze Image Attachment (GPT-4o vision)
              │           └─► Combine Email and Image Analysis (Set)
              │                 └─► AI Agent ──────────────────────┐
              └─► [NO — text only]                                 │
                    └─► Prepare Text-Only Query (Set)              │
                          └─► AI Agent ──────────────────────────┐ │
                                                                 ▼ ▼
                                                        Format Email Body (Code)
                                                          └─► Store in PostgreSQL
                                                                └─► Mark Read & Label Important
                                                                      └─► Send Email Response
```

---

## Nodes (19 total)

### Trigger
| Node | Type | Description |
|------|------|-------------|
| Gmail Trigger | gmailTrigger | Polls every minute for UNREAD emails |

### Email Processing
| Node | Type | Description |
|------|------|-------------|
| Get Full Message with Attachments | gmail (get) | Fetches full message with binary attachments (`attachment_*` prefix) |
| Check for Attachments | IF | Checks `Object.keys($binary).filter(k => k.startsWith('attachment_')).length > 0` |

### Image Path (attachment present)
| Node | Type | Description |
|------|------|-------------|
| Analyze Image Attachment | openAi (image analyze) | GPT-4o high-detail analysis of `attachment_0` |
| Combine Email and Image Analysis | Set | Merges email text + image analysis into `combinedQuery` |

### Text Path (no attachment)
| Node | Type | Description |
|------|------|-------------|
| Prepare Text-Only Query | Set | Packages email text into `combinedQuery` |

### AI Agent + Knowledge Base
| Node | Type | Description |
|------|------|-------------|
| AI Agent | langchain.agent | Reads `combinedQuery`, queries Google Sheets KB, writes reply |
| OpenAI Chat Model | lmChatOpenAi | Model: `gpt-4.1-mini` — powers the AI Agent |
| Company Overview | googleSheetsTool | KB sheet — company background, values |
| Product Categories | googleSheetsTool | KB sheet — full case product range |
| Materials & Build Specs | googleSheetsTool | KB sheet — plywood, foam, hardware, finish |
| Industries Served | googleSheetsTool | KB sheet — sectors and industries |
| Custom Case intake Fields | googleSheetsTool | KB sheet — custom quote intake requirements |
| Road Trunk Size Guide | googleSheetsTool | KB sheet — standard sizes in mm/cm/ft |
| Case Types & Styles | googleSheetsTool | KB sheet — briefcase, rack, Euro Trucker, etc. |

### Output
| Node | Type | Description |
|------|------|-------------|
| Format Email Body | Code (JS) | Converts AI markdown → styled HTML email; extracts metadata for storage |
| Store in PostgreSQL | postgres | Auto-maps `$json` fields to `NSP_gmail.com` table (Supabase) |
| Mark Read & Label Important | gmail (markAsRead) | Marks the original message as read |
| Send Email Response | gmail (send) | Sends HTML reply to sender; subject prefixed with `Re:` |

---

## Data Flow: Format Email Body Output

The Code node (`prompts/format_email_body.js`) outputs these fields in `$json`:

| Field | Type | Description |
|-------|------|-------------|
| `formatted_email` | string | Full HTML email body (sent to customer) |
| `ai_response` | string | Raw AI text output |
| `email_from` | string | Sender address (RFC 5322 quotes stripped) |
| `subject` | string | Original email subject |
| `query_text` | string | Customer's original email text |
| `has_image` | boolean | Whether an image attachment was present |

---

## Database

**Supabase project:** `YOUR_SUPABASE_PROJECT_ID`
**Table:** `NSP_gmail.com`

See `database/schema.sql` for the full table definition.

| Column | Type | Source |
|--------|------|--------|
| `id` | bigint (auto) | Postgres IDENTITY |
| `created_at` | timestamptz (auto) | Postgres DEFAULT now() |
| `email_from` | varchar | Format Email Body |
| `subject` | text | Format Email Body |
| `query_text` | text | Format Email Body |
| `ai_response` | text | Format Email Body |
| `formatted_email` | text | Format Email Body |
| `has_image` | boolean | Format Email Body |

---

## Knowledge Base

**Google Sheet ID:** `YOUR_GOOGLE_SHEET_ID`
**Sheet name:** `NSP_Cases_Data`

7 sheets/tabs used as AI tools:
- Company Overview
- Product Categories
- Materials & Build Specs
- Industries Served
- Custom Case Intake Fields
- Road Trunk Size Guide
- Case Types & Styles

---

## Credentials Required

| Credential | n8n Type | Used By |
|-----------|---------|---------|
| Gmail account | gmailOAuth2 | Trigger, Get Message, Mark Read, Send |
| OpenAi account 3 | openAiApi | Image Analysis (GPT-4o) |
| OpenAi account 4 | openAiApi | Chat Model (gpt-4.1-mini) |
| Google Sheets OAuth2 API | googleSheetsOAuth2Api | All 7 KB tool nodes |
| Postgres account | postgres | Store in PostgreSQL (Supabase) |

See `.env.example` for credential IDs on the current n8n instance.

---

## Files in This Folder

```
NSP_email_enquire/
├── workflow.json              ← Full n8n workflow export (import directly into n8n)
├── README.md                  ← This file
├── .env.example               ← Credential IDs and environment references
├── NSP_Cases_Data.xlsx        ← Local copy of the knowledge base spreadsheet
├── claud.md                   ← Claude Code project notes
├── prompts/
│   ├── system_prompt.md       ← AI Agent system message (full prompt)
│   └── format_email_body.js   ← Code node JavaScript (email formatting + metadata)
└── database/
    └── schema.sql             ← Supabase table schema (run to recreate table)
```

---

## Importing to a New n8n Instance

1. Run `database/schema.sql` in Supabase SQL Editor
2. Create all 5 credentials in n8n (see `.env.example`)
3. Import `workflow.json` via n8n UI → Workflows → Import
4. Re-assign credentials in each node (n8n will prompt on import)
5. Set the Gmail Trigger to the correct inbox
6. Activate the workflow

---

## Known Fixes Applied

**2026-04-09 — RFC 5322 email_from format bug**
- Issue: `email_from` values like `"Display Name" <email@domain.com>` caused n8n's auto-map JSON type-detector to fail with `Unexpected non-whitespace character after JSON at position 21`
- Fix: Added `.replace(/^"([^"]+)"\s*(<[^>]+>)$/, '$1 $2')` in Format Email Body code node to strip quoted display name format
- Result: `email_from` stored as `Display Name <email@domain.com>` (no surrounding quotes)
