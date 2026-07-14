# Unolo — Field Force Management System

> **Enterprise-grade field force management platform** with real-time GPS tracking, geo-fencing, task management, and a live admin dashboard. Built with React, Node.js, PostgreSQL, and Firebase.

![Stack](https://img.shields.io/badge/Stack-React_%2B_Node.js_%2B_PostgreSQL-informational?style=flat-square)
![Firebase](https://img.shields.io/badge/Auth-Firebase-FFCA28?style=flat-square&logo=firebase)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

---

## 📋 System Overview

Unolo is a full-stack **Field Force Management App** that enables organizations to manage their mobile workforce in real time. It covers the complete employee lifecycle — from login and GPS check-in to task completion and exportable reports.

### Architecture

```
┌──────────────────────┐     ┌─────────────────────────┐
│   Admin Dashboard    │     │   Employee Mobile App    │
│   (React + Vite)     │     │   (React PWA / RN)       │
└────────┬─────────────┘     └──────────┬──────────────┘
         │                              │
         ▼                              ▼
┌─────────────────────────────────────────────────────┐
│             Node.js / Express REST API               │
│                   (server.js)                        │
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
| Frontend (Employee) | React PWA / React Native |
| Backend API | Node.js, Express.js |
| Database | PostgreSQL (with PostGIS for spatial queries) |
| Authentication | Firebase Auth |
| Push Notifications | Firebase Cloud Messaging (FCM) |
| Maps | Google Maps / Leaflet.js |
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
git clone https://github.com/VipulChobisa-AIOps/unolo-field-force.git
cd unolo-field-force
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
# Fill in your credentials
```

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/unolo_db

# Firebase
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_app_id

# Gemini (for AI-powered reports)
GEMINI_API_KEY=your_gemini_api_key
```

### 3. Initialize Database
```bash
psql -U postgres -d unolo_db -f schema.sql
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
unolo/
├── src/
│   ├── components/
│   │   ├── dashboard/
│   │   │   └── AdminDashboard.tsx    # Full admin panel (live map, reports, tasks)
│   │   ├── mobile/
│   │   │   └── EmployeeMobile.tsx    # Employee app (check-in, tasks, GPS)
│   │   └── ui/                       # Shared UI components (shadcn/ui)
│   ├── hooks/                        # Custom React hooks
│   ├── lib/                          # Utility functions
│   ├── App.tsx                       # Root with role-based routing
│   └── main.tsx
├── server.js                         # Express REST API + WebSocket
├── schema.sql                        # PostgreSQL schema with PostGIS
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
- `locations` — Real-time GPS location stream (PostGIS geometry)
- `tasks` — Task assignments with status and attachments
- `geofences` — Configured zones with polygon coordinates
- `reports` — Generated attendance and activity reports

---

## 📱 Role-Based Views

| Feature | Admin | Manager | Employee |
|---|:---:|:---:|:---:|
| Live Map (all employees) | ✅ | ✅ | ❌ |
| Task Creation | ✅ | ✅ | ❌ |
| Task Update | ✅ | ✅ | ✅ |
| Export Reports | ✅ | ✅ | ❌ |
| Check-in / Check-out | ❌ | ❌ | ✅ |
| View Own Tasks | ✅ | ✅ | ✅ |
| Geo-fence Management | ✅ | ❌ | ❌ |

---

## 👨‍💻 Author

**Vipul Kumar Chobisa** — AI-Ops Specialist
B.Tech (Computer Engineering) · MBA (Operations & Production Management)

- 🔗 GitHub: [VipulChobisa-AIOps](https://github.com/VipulChobisa-AIOps)
- 🌐 Web: [ask4write.com](https://ask4write.com)
- 📺 YouTube: [@vipulrockstar](https://youtube.com/@vipulrockstar)

---

## 📄 License

MIT — see LICENSE for details.
