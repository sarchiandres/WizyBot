# Wizybot – AI Customer Service & Sales Chatbot

A NestJS API that powers an AI chatbot capable of searching products and converting currencies using OpenAI Chat Completions with Function Calling.

## Architecture

```
src/
├── chatbot/
│   ├── dto/
│   │   ├── chat-request.dto.ts   # Input DTO
│   │   └── chat-response.dto.ts  # Output DTO
│   ├── chatbot.controller.ts     # POST /chatbot/chat
│   ├── chatbot.service.ts        # OpenAI function-calling loop
│   └── chatbot.module.ts
├── products/
│   ├── products.service.ts       # CSV reader + keyword search   
│   └── products.module.ts
├── currency/
│   ├── currency.service.ts       # Open Exchange Rates integration
│   └── currency.module.ts
├── data/
│   └── products_list.csv         # Product catalogue
├── app.module.ts
└── main.ts                       # Swagger setup + bootstrap
```

### Function-calling flow

```
User query
    │
    ▼
[1] First LLM call  ──► model decides which tool(s) to call
    │
    ▼
[2] Execute tool(s): searchProducts() | convertCurrencies()
    │
    ▼
[3] Second LLM call with tool results appended to message history
    │
    ▼
[4] Final plain-text answer returned to the user
```

## Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in:

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key |
| `OPENAI_MODEL` | Model to use (default: `gpt-4o-mini`) |
| `OPEN_EXCHANGE_RATES_APP_ID` | Free App ID from [openexchangerates.org](https://openexchangerates.org/signup/free) |
| `PORT` | Server port (default: `3000`) |

### 3. (Optional) Replace the product CSV

Swap `src/data/products_list.csv` with your own file. Expected columns:

```
id, name, description, price, currency, category
```

### 4. Run

```bash
# development (watch mode)
pnpm start:dev

# production
pnpm build && pnpm start:prod
```

## API

### POST /chatbot/chat

**Request body:**
```json
{ "query": "I am looking for a phone" }
```

**Response:**
```json
{ "response": "Here are two phones I found for you: ..." }
```

### Swagger UI

Browse and test the full API at **http://localhost:3000/api**

## Test queries

```bash
# Product search
curl -X POST http://localhost:3000/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "I am looking for a phone"}'

curl -X POST http://localhost:3000/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "I am looking for a present for my dad"}'

curl -X POST http://localhost:3000/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "How much does a watch cost?"}'

# Currency conversion
curl -X POST http://localhost:3000/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "What is the price of the watch in Euros"}'

curl -X POST http://localhost:3000/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "How many Canadian Dollars are 350 Euros"}'
```
