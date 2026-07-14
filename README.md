# Field Force Management by AskforWrite

> **Enterprise-grade field force management platform** with real-time GPS tracking, geo-fencing, task management, and a live admin dashboard. Built with React, Node.js, PostgreSQL, and Firebase.

![Stack](https://img.shields.io/badge/Stack-React_%2B_Node.js_%2B_PostgreSQL-informational?style=flat-square)
![Firebase](https://img.shields.io/badge/Auth-Firebase-FFCA28?style=flat-square&logo=firebase)
![Brand](https://img.shields.io/badge/By-AskforWrite-6366f1?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

---

## 📋 System Overview

**Field Force Management by AskforWrite** is a full-stack platform that enables organizations to manage their mobile workforce in real time. It covers the complete employee lifecycle — from login and GPS check-in to task completion and exportable reports.

### Architecture

```
┌──────────────────────┐     ┌─────────────────────────┐
│   Admin Dashboard    │     │   Employee Mobile App    │
│   (React + Vite)     │     │   (React PWA)            │
└────────┬─────────────┘     └──────────┬──────────────┘
         │                              │
         ▼                              ▼
┌─────────────────────────────────────────────────────┐
│             Node.js / Express REST API               │
│                   (server.js : port 4000)            │
└──────────────────────┬──────────────────────────────┘
                       │
         ┌─────────────┴─────────────┐
         ▼                           ▼
  ┌─────────────┐           ┌─────────────────┐
  │ PostgreSQL  │           │    Firebase      │
  │ (GPS data,  │           │ (Auth + Push     │
  │  tasks,     │           │  Notifications)  │
  │  reports)   │           └─────────────────┘
  └─────────────┘
```

---

## ✨ Features

### 👤 Authentication & Access Control
- Login via Mobile Number or Email
- Role-based access: **Admin**, **Manager**, **Employee**
- Firebase Authentication with session persistence

### 📍 GPS & Location Tracking
- ✅ Employee **Check-in / Check-out** with GPS coordinates
- ✅ **Real-time location tracking** (live map view)
- ✅ **Background tracking** (even when app is closed)
- ✅ **Route history** — full movement path replay
- ✅ **Geo-fencing** — entry/exit alerts with configurable zones

### ✅ Task Management
- Task creation and assignment by Admin/Manager
- Employee task list with status tracking
- Task status: **Pending → In Progress → Done**
- Add notes, photos, and file attachments to tasks
- Daily visit reporting per employee

### 📊 Admin Dashboard
- **Live map view** of all employees simultaneously
- Employee **activity monitoring** (active/inactive status)
- Attendance history with calendar view
- Reports: Attendance, Task completion, Distance traveled
- **Export reports** to Excel (XLSX) and PDF

### 🔔 Notifications
- Push notifications for task assignments and reminders
- Firebase Cloud Messaging (FCM) integration
- In-app notification center

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend (Admin) | React 19, TypeScript, Tailwind CSS, Recharts |
| Frontend (Employee) | React PWA |
| Backend API | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | Firebase Auth |
| Push Notifications | Firebase Cloud Messaging (FCM) |
| UI Components | shadcn/ui, Radix UI, Lucide Icons |
| Animations | Framer Motion |
| File Export | XLSX, jsPDF |

---

## ⚙️ Setup & Development

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Firebase project (with Auth + FCM enabled)

### 1. Clone & Install
```bash
git clone https://github.com/VipulChobisa-AIOps/field-force-management.git
cd field-force-management
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
# Fill in your credentials
```

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/fieldforce_db

# Firebase
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_app_id

# Gemini (for AI-powered reports)
GEMINI_API_KEY=your_gemini_api_key
```

### 3. Initialize Database
```bash
psql -U postgres -d fieldforce_db -f schema.sql
```

### 4. Run Development
```bash
# Start the API server (port 4000)
node server.js

# Start the React frontend (port 3000)
npm run dev
```

---

## 📂 Project Structure

```
field-force-management/
├── src/
│   ├── components/
│   │   ├── dashboard/
│   │   │   └── AdminDashboard.tsx    # Full admin panel (live map, reports, tasks)
│   │   ├── mobile/
│   │   │   └── EmployeeMobile.tsx    # Employee app (check-in, tasks, GPS)
│   │   └── ui/                       # Shared UI components (shadcn/ui)
│   ├── hooks/                        # Custom React hooks
│   ├── lib/                          # Firebase & utility functions
│   ├── App.tsx                       # Root with role-based routing
│   └── main.tsx
├── server.js                         # Express REST API
├── schema.sql                        # Full PostgreSQL schema
├── firestore.rules                   # Firebase security rules
├── firebase-blueprint.json           # Firebase project configuration
├── .env.example                      # Environment variable template
└── package.json
```

---

## 🗄️ Database Schema

Key tables in `schema.sql`:
- `users` — Employee profiles with roles
- `attendance` — Check-in/out records with GPS coordinates
- `tasks` — Task assignments with status and attachments
- `orders` — Product orders per field employee
- `expenses` — Expense claims and approvals
- `geofence_logs` — Entry/exit events per zone

---

## 📱 Role-Based Views

| Feature | Admin | Manager | Employee |
|---|:---:|:---:|:---:|
| Live Map (all employees) | ✅ | ✅ | ❌ |
| Task Creation | ✅ | ✅ | ❌ |
| Task Status Update | ✅ | ✅ | ✅ |
| Export Reports | ✅ | ✅ | ❌ |
| Check-in / Check-out | ❌ | ❌ | ✅ |
| View Own Tasks | ✅ | ✅ | ✅ |
| Geo-fence Management | ✅ | ❌ | ❌ |

---

## 👨‍💻 Author

**Vipul Kumar Chobisa** — AI-Ops Specialist
B.Tech (Computer Engineering) · MBA (Operations & Production Management)

- 🔗 GitHub: [VipulChobisa-AIOps](https://github.com/VipulChobisa-AIOps)
- 🌐 Web: [ask4write.com](https://ask4write.com) | [askforwrite.info](https://askforwrite.info)
- 📺 YouTube: [@vipulrockstar](https://youtube.com/@vipulrockstar)

---

## 📄 License

MIT — see LICENSE for details.
