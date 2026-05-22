# Tennis Reservation System

A modern Angular v21 application for managing tennis court reservations with Supabase backend.

## Prerequisites

- Node.js (v20.19.0 or higher)
- Docker (for local Supabase)
- npm

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start Supabase locally:
```bash
npm run supabase:start
```

This will start a local Supabase instance in Docker. The first time you run this, it will download the necessary Docker images.

3. Check Supabase status:
```bash
npm run supabase:status
```

## Development

Run the development server:
```bash
npm start
```

Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Testing

### Unit Tests
Run unit tests with Vitest:
```bash
npm run test:run
```

### E2E Tests
Run end-to-end tests with Playwright:
```bash
npm run e2e
```

Run E2E tests in UI mode:
```bash
npm run e2e:ui
```

## Tech Stack

- **Framework**: Angular v21
- **Styling**: Tailwind CSS
- **UI Components**: Spartan UI
- **Backend**: Supabase (PostgreSQL + Auth)
- **Testing**: Vitest, Playwright

## Project Structure

```
src/
├── app/
│   ├── components/     # UI components
│   ├── services/       # Business logic and data services
│   ├── guards/         # Route guards
│   └── models/         # TypeScript interfaces
├── environments/       # Environment configurations
└── styles.css         # Global styles with Tailwind
```

## Supabase Commands

- Start Supabase: `npm run supabase:start`
- Stop Supabase: `npm run supabase:stop`
- Check status: `npm run supabase:status`

## Build

Build the project:
```bash
npm run build
```

The build artifacts will be stored in the `dist/` directory.
