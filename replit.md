# Academic Task Manager (Taskly)

## Overview

This is a full-stack academic task management application built with React, Express.js, TypeScript, and PostgreSQL. The application helps students manage their academic tasks, track progress, earn XP points, and upload syllabi for automatic AI-powered task extraction using OpenAI.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui component library
- **State Management**: TanStack Query (React Query) for server state
- **Routing**: Wouter for client-side routing
- **Build Tool**: Vite for development and bundling

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **File Uploads**: Multer for handling file uploads (syllabus processing)
- **API**: RESTful API endpoints under `/api`

### Database Design
- **Users**: Store user profiles, XP, levels, study streaks
- **Courses**: Academic courses with progress tracking
- **Tasks**: Individual assignments with due dates, priorities, and XP rewards
- **Achievements**: Gamification system for user engagement
- **Syllabus**: Store uploaded syllabus documents for task extraction

## Key Components

### Core Features
1. **Dashboard**: Central hub showing stats, upcoming tasks, and quick actions
2. **Weekly Planner**: Comprehensive week-view task management with daily organization
   - Week navigation (previous/next/current week)
   - Daily task grouping with visual progress indicators
   - Inline task status updates and completion tracking
   - Task management (add/edit/delete) with backend sync
   - Week summary with completion statistics
3. **Task Management**: Create, update, and track academic assignments
4. **Calendar View**: Monthly calendar grid with task visualization, navigation between months, and today's task summary
5. **Progress Tracking**: XP system, levels, and course completion rates
6. **Achievements**: Gamification with badges and rewards
7. **AI-Powered Syllabus Upload**: Upload PDF/TXT files with OpenAI-powered parsing to automatically extract assignments, due dates, and course information

### UI Components
- Comprehensive component library using Radix UI primitives
- Consistent design system with CSS variables for theming
- Responsive design for mobile and desktop
- Form handling with validation
- Modal dialogs and toast notifications

### Authentication
- Simplified authentication system (MVP approach)
- Single hardcoded user ID for development
- Ready for proper authentication integration

## Data Flow

### Client-Server Communication
1. **API Requests**: All data fetching through TanStack Query
2. **Real-time Updates**: Optimistic updates with cache invalidation
3. **File Uploads**: Multipart form data for syllabus processing
4. **Error Handling**: Global error boundaries and toast notifications

### State Management
1. **Server State**: Managed by TanStack Query with caching
2. **UI State**: Local React state for forms and interactions
3. **Global State**: Minimal global state, mostly server-driven

### Database Operations
1. **Drizzle ORM**: Type-safe database operations
2. **Schema Validation**: Zod schemas for data validation
3. **Migrations**: Database schema versioning with Drizzle Kit

## External Dependencies

### Core Libraries
- **@tanstack/react-query**: Server state management
- **drizzle-orm**: Database ORM
- **@neondatabase/serverless**: PostgreSQL database connection
- **wouter**: Lightweight routing
- **zod**: Schema validation
- **multer**: File upload handling

### UI Libraries
- **@radix-ui/***: Accessible UI primitives
- **lucide-react**: Icon library
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Component variant handling

### Development Tools
- **vite**: Build tool and dev server
- **typescript**: Type safety
- **drizzle-kit**: Database migrations
- **tsx**: TypeScript execution

## Deployment Strategy

### Build Process
1. **Frontend**: Vite builds React app to `dist/public`
2. **Backend**: ESBuild bundles server code to `dist/index.js`
3. **Database**: Drizzle migrations for schema updates

### Environment Configuration
- **DATABASE_URL**: PostgreSQL connection string
- **NODE_ENV**: Environment mode (development/production)
- **File Storage**: Local storage for uploaded files (ready for cloud storage)

### Scripts
- `dev`: Development server with hot reload
- `build`: Production build for both frontend and backend
- `start`: Production server
- `db:push`: Apply database schema changes

### Hosting Requirements
- Node.js runtime environment
- PostgreSQL database
- File storage capability
- Environment variable support

The application is designed for easy deployment on platforms like Replit, Vercel, or any Node.js hosting service with PostgreSQL support.