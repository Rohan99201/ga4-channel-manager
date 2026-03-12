# GA4 Channel Group Manager

A production-grade full-stack application to create, update, copy, and manage **custom channel groups** in Google Analytics 4 directly from a polished UI — with live sync to GA4 via the Analytics Admin API.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 **Google OAuth2** | Secure login with `analytics.edit` scope |
| 🏢 **Account Browser** | Lists all GA4 accounts + properties the user has access to |
| 📋 **Channel Group List** | View all custom + system groups per property |
| ➕ **Create Group** | Full rule builder with visual AND/OR condition editor |
| ✏️ **Update Group** | Edit existing channel group rules and metadata |
| 🗑️ **Delete Group** | Remove custom groups (system groups protected) |
| 📤 **Copy to Property** | Copy a group to any accessible GA4 property |
| 🔁 **Bulk Copy** | Copy to multiple properties at once with custom name template |
| 🔍 **Smart Suggestions** | Type a channel name → get recommended `source / medium` pairs + UTM examples |
| 🧠 **Filter Templates** | Auto-generate GA4 filter expressions from channel suggestions |
| 🛡️ **Rate Limiting** | 200 req/15min per IP for API protection |
| 📊 **Session Management** | 24hr sessions with auto token refresh |

---

## 🏗️ Architecture

```
ga4-channel-manager/
├── backend/                     # Node.js + Express API
│   ├── server.js                # Main server + middleware
│   ├── routes/
│   │   ├── auth.js              # OAuth2 login/callback/logout
│   │   ├── accounts.js          # GA4 accounts + properties
│   │   ├── channelGroups.js     # Full CRUD + copy/bulk-copy
│   │   └── suggestions.js       # Source/medium intelligence
│   ├── services/
│   │   └── analyticsAdmin.js    # GA4 Admin API wrapper
│   ├── middleware/
│   │   └── auth.js              # Session auth guard
│   └── utils/
│       └── oauth.js             # Google OAuth2 client factory
│
└── frontend/                    # React 18 SPA
    └── src/
        ├── pages/
        │   ├── LoginPage.jsx    # OAuth entry + feature overview
        │   └── Dashboard.jsx    # Main app (accounts, groups, modals)
        ├── components/
        │   └── ChannelGroupForm.jsx  # Rule builder + smart suggestions
        ├── context/
        │   └── AuthContext.jsx  # Auth state + auto-refresh
        └── utils/
            └── api.js           # Axios client with interceptors
```

---

## 🚀 Quick Start

### 1. Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Enable the **Google Analytics Admin API**:
   - APIs & Services → Library → search "Google Analytics Admin API" → Enable
4. Create OAuth credentials:
   - APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client IDs
   - Application type: **Web application**
   - Authorized redirect URIs: `http://localhost:3001/auth/callback`
   - Copy the **Client ID** and **Client Secret**
5. Configure OAuth consent screen:
   - External type, add your email as test user
   - Scopes: `analytics.readonly`, `analytics.edit`

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your Google credentials
npm install
npm start
# → Running on http://localhost:3001
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm start
# → Running on http://localhost:3000
```

---

## ⚙️ Environment Variables

### Backend `.env`

```env
GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your_secret
GOOGLE_REDIRECT_URI=http://localhost:3001/auth/callback
SESSION_SECRET=a_random_32_char_secret_string
FRONTEND_URL=http://localhost:3000
PORT=3001
NODE_ENV=development
```

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/auth/login` | Get Google OAuth URL |
| `GET` | `/auth/callback` | OAuth code exchange (redirect) |
| `GET` | `/auth/me` | Get current user |
| `POST` | `/auth/logout` | Clear session |

### Accounts
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/accounts` | List GA4 accounts |
| `GET` | `/api/accounts/:id/properties` | List properties |

### Channel Groups
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/channel-groups/:propertyId` | List all groups |
| `GET` | `/api/channel-groups/:propertyId/:groupId` | Get single group |
| `POST` | `/api/channel-groups/:propertyId` | Create group |
| `PATCH` | `/api/channel-groups/:propertyId/:groupId` | Update group |
| `DELETE` | `/api/channel-groups/:propertyId/:groupId` | Delete group |
| `POST` | `/api/channel-groups/:propertyId/:groupId/copy` | Copy to property |
| `POST` | `/api/channel-groups/:propertyId/:groupId/bulk-copy` | Copy to multiple |

### Suggestions
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/suggestions/source-medium?channel=paid+social` | Source/medium suggestions |
| `GET` | `/api/suggestions/channels` | All known channel types |
| `GET` | `/api/suggestions/filter-templates?channel=email` | GA4 filter expression |

---

## 🧠 Smart Suggestions

When building channel rules, type a channel name and the system will suggest:
- Recommended `source` / `medium` pairs for that channel type
- Which advertising platforms use those parameters
- GA4's default matching criteria for that channel
- A pre-built GA4 filter expression you can apply with one click

**Supported channels:** Paid Social, Organic Social, Paid Search, Organic Search, Email, Display, Paid Video, Organic Video, Affiliates, Referral, Direct, SMS, Cross-network, Audio, Paid Shopping, Organic Shopping, Mobile Push

---

## 🔒 Security

- Sessions are HTTP-only, never exposed to JS
- All API routes protected by session middleware
- Rate limiting: 200 requests / 15 minutes per IP
- CORS restricted to frontend origin
- Helmet.js security headers
- OAuth scopes: only `analytics.edit` + `analytics.readonly`

---

## 🐳 Docker (Production)

```yaml
# docker-compose.yml
version: '3.8'
services:
  backend:
    build: ./backend
    ports: ["3001:3001"]
    environment:
      - NODE_ENV=production
      - GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID}
      - GOOGLE_CLIENT_SECRET=${GOOGLE_CLIENT_SECRET}
      - GOOGLE_REDIRECT_URI=https://yourdomain.com/auth/callback
      - SESSION_SECRET=${SESSION_SECRET}
      - FRONTEND_URL=https://yourdomain.com
    restart: unless-stopped

  frontend:
    build: ./frontend
    ports: ["3000:80"]
    depends_on: [backend]
    restart: unless-stopped
```

---

## 📝 Channel Group Payload Example

```json
{
  "displayName": "Paid Social Channels",
  "description": "All traffic from paid social media campaigns",
  "groupingRule": [
    {
      "displayName": "Facebook Paid",
      "expression": {
        "andGroup": {
          "expressions": [
            {
              "filter": {
                "fieldName": "sessionSource",
                "stringFilter": { "matchType": "EXACT", "value": "facebook" }
              }
            },
            {
              "filter": {
                "fieldName": "sessionMedium",
                "stringFilter": { "matchType": "EXACT", "value": "paid_social" }
              }
            }
          ]
        }
      }
    }
  ]
}
```

---

## 📄 License

MIT — feel free to fork and extend for your analytics team.
