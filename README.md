# Task Manager Application

A full-stack task management application built with React (frontend) and ASP.NET Core (backend), featuring real-time notifications, priority-based sorting, and RabbitMQ integration for reminder processing.

### Components

**1. Frontend (Port 3000)**
- Single-page application with manual Redux state management
- Features task CRUD operations, real-time notifications, dual sorting
- Client-side validation with confirmation dialogs

**2. Backend (Port 5073)**
- RESTful API with Entity Framework Core
- Implements optimistic concurrency control using row versioning
- CORS-enabled for cross-origin requests from React frontend

**3. Database (SQL Server)**
- Stores tasks with rich model: title, description, due date/time, priority, user details, tags
- Supports many-to-many relationship between tasks and tags
- Uses timestamp-based concurrency tokens

**4. Worker Service (RabbitMQ)**
- Background service that polls database every 30 seconds
- Identifies overdue tasks and publishes reminders to RabbitMQ
- Consumes queue messages and logs notifications

### Technology Stack

**Frontend:**
- React 18.x
- Redux (manual implementation)
- JavaScript ES6+, CSS3

**Backend:**
- ASP.NET Core 10.0
- Entity Framework Core 10.0.1
- SQL Server (LocalDB/Express)
- RabbitMQ.Client 7.2.0

## Setup Instructions

### Prerequisites

**Required Software:**
- .NET SDK 10.0 
- Node.js 16.x or later 
- SQL Server (LocalDB or Express)
- RabbitMQ

### Installation Steps

#### 1. Clone Repository
```bash
git clone <repository-url>
cd supercom
```

#### 2. Database Setup

**Option A: SQL Server Express (Recommended)**
```bash
# Update connection string in TaskManagerAPI/appsettings.json:
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=.\\SQLEXPRESS;Database=TaskManagerDB;Trusted_Connection=True;TrustServerCertificate=True;"
  }
}
```

**Option B: LocalDB (Automatic)**
- Application uses LocalDB by default if no connection string provided
- Database schema created automatically on first run

#### 3. RabbitMQ Setup

**Using Docker (Recommended):**
```bash
docker run -d --hostname my-rabbit --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

Management UI available at: http://localhost:15672 (guest/guest)

#### 4. Backend Setup
```bash
cd TaskManagerAPI
dotnet restore
dotnet build
dotnet run
```

Expected behavior:
- Creates database schema automatically
- Seeds sample task for verification
- Listens on http://localhost:5073

#### 5. Frontend Setup
```bash
cd task-manager-frontend
npm install
npm start
```

Frontend accessible at: http://localhost:3000

#### 6. Worker Service (Optional)
```bash
cd TaskManagerWorker
dotnet restore
dotnet build
dotnet run
```

### Project Structure

```
supercom/
├── TaskManagerAPI/              # ASP.NET Core Web API
│   ├── Controllers/
│   │   └── TasksController.cs   # REST API endpoints
│   ├── Data/
│   │   └── AppDbContext.cs      # EF Core DbContext
│   ├── Models/
│   │   └── TaskItem.cs          # Domain models
│   ├── Services/
│   │   ├── ReminderService.cs   # Business logic
│   │   └── RabbitMqWorker.cs    # Background worker
│   └── Program.cs               # Application entry point
│
├── TaskManagerWorker/           # Standalone Worker Service
│   ├── Worker.cs                # Background task processor
│   └── Program.cs
│
├── task-manager-frontend/       # React SPA
│   ├── src/
│   │   ├── components/
│   │   │   ├── TaskForm.js      # Create/Edit form
│   │   │   └── TaskList.js      # Task display grid
│   │   ├── store/
│   │   │   └── tasksSlice.js    # Redux state management
│   │   ├── api/
│   │   │   └── tasksApi.js      # API client
│   │   └── App.js               # Main component
│   └── package.json
│
└── README.md
```

## Key Implementations

Concurrency Control
public byte[]? RowVersion { get; set; }  // Concurrency token
Prevents lost updates when multiple processes modify the same task simultaneously using Entity Framework's timestamp-based concurrency tokens.
This ensures that when multiple worker instances try to process the same overdue task, only one succeeds in marking it as reminded and publishing the message.

### 2. RabbitMQ Worker Pattern

Background service that polls the database for overdue tasks and processes them through a message queue.



Key Features:
- Manual Acknowledgment: Messages only removed after successful processing
- Concurrency

### 3. Manual Redux State Management

Implements Redux pattern without Redux Toolkit, demonstrating core concepts.

Design Decisions:
- Server is source of truth: always fetch after mutations
- Simple with guaranteed consistency updates

### 4. Real-time Due Task Notifications

Browser-based notifications

one minute alert for task 
color based if task is due or overdue
approve before saving date

### 5. Dual Sorting Algorithm

Toggle between time-based and priority-based sorting with secondary sort criteria.
- Time Mode: Urgent upcoming tasks appear first, with higher-priority items breaking ties
- Priority Mode: Critical tasks appear first, with earlier due dates breaking ties
- Two-column grid maintains sort order: left-to-right, top-to-bottom

**Created by:** Erez  
**Last Updated:** January 2025  
**Version:** 1.0