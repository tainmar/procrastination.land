# ProcrastiNation - Web Application

## Overview

ProcrastiNation is a full-stack web application designed as a curated collection of time-wasting websites. The application features a playful interface where users can discover and submit procrastination-worthy websites, with admin controls for content moderation and user management.

The application uses a modern React frontend with a Node.js/Express backend, PostgreSQL database via Neon, and includes features like user authentication, content submission, email notifications, and an admin dashboard.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Components**: Radix UI primitives with shadcn/ui component library for consistent design
- **Styling**: Tailwind CSS with custom theme configuration supporting light/dark modes
- **State Management**: TanStack React Query for server state management and caching
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod schema validation
- **Animations**: Framer Motion for UI animations and canvas-confetti for celebrations

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Authentication**: Passport.js with local strategy and session management
- **Password Security**: Built-in crypto module with scrypt hashing and salt
- **API Design**: RESTful endpoints with JSON responses
- **Error Handling**: Centralized error middleware with structured error responses

### Database Layer
- **Database**: PostgreSQL hosted on Neon (serverless)
- **ORM**: Drizzle ORM with type-safe queries and migrations
- **Schema**: Includes users, websites, and categories tables with proper relationships
- **Connection**: Connection pooling via @neondatabase/serverless

### Data Models
- **Users**: Username/password authentication with admin flag
- **Websites**: URL, title, description, category, time estimates, click tracking, approval status
- **Categories**: Organized classification system for websites

### Authentication & Authorization
- **Session Management**: Express sessions with PostgreSQL session store
- **Password Security**: Scrypt-based hashing with random salts
- **Admin Controls**: Role-based access for content moderation
- **Protected Routes**: Client-side route protection with authentication checks

### Email Integration
- **Service**: Resend API for transactional emails
- **Use Cases**: Admin notifications for new website suggestions
- **Templates**: HTML email templates for suggestion notifications

### Content Management
- **Submission System**: User-submitted website suggestions with metadata extraction
- **Approval Workflow**: Admin review and approval process for new content
- **Metadata Extraction**: Automatic favicon and title extraction using Cheerio
- **Click Tracking**: Analytics for website popularity

## External Dependencies

### Core Services
- **Neon Database**: Serverless PostgreSQL hosting for data persistence
- **Resend**: Email delivery service for admin notifications

### Development & Build Tools
- **Vite**: Frontend build tool and development server with HMR
- **TypeScript**: Type safety across frontend and backend
- **Drizzle Kit**: Database migrations and schema management

### UI & Styling
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Inter Font**: Google Fonts integration for typography

### External APIs
- **Website Metadata**: Axios for fetching website favicons and titles
- **Cheerio**: Server-side HTML parsing for metadata extraction

### Monitoring & Analytics
- **Click Tracking**: Local storage for user interaction tracking
- **Error Logging**: Console-based error reporting

The application follows a clean separation of concerns with shared TypeScript schemas between frontend and backend, ensuring type safety across the entire stack.