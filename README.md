# TASKVOID

**Your Tasks. Your Focus. Your Domain.**

TASKVOID is a personal productivity and task management foundation that brings task organization and a focus timer into one clean, futuristic interface.

## Features
- Dashboard overview of tasks and focus sessions
- Task creation, editing, deletion, completion, filtering, and search
- Pomodoro-style focus timer with focus and break modes
- Monthly calendar showing pending task due dates
- Productivity analytics for task progress and focus activity
- Local browser persistence using `localStorage`
- Sort tasks by due date or priority
- Overdue and due-today highlighting
- Undo deleted tasks
- JSON export/import for data backup
- Custom focus session duration
- Timestamp-based timer for accuracy in background tabs
- Live tab-title countdown and browser notification on completion
- Responsive dark UI with violet and cyan accents

## Tech Stack
- HTML5, CSS3, Vanilla JavaScript
- Bootstrap 5
- Font Awesome
- Chart.js
- localStorage

## Run
Open `index.html` in a modern browser. Internet access is required to load CDN-based Bootstrap, icons, fonts, and Chart.js assets.

## Scope
This is TASKVOID's foundational version. Features are designed to provide essential productivity functionality while leaving room for future improvements.

All data is stored in the current browser using local storage. There is no backend, account system, or cloud synchronization.

## Changelog (v1.1)
- Fixed: Date handling previously used UTC, causing incorrect dates between midnight and 5:30 AM in IST. Now uses local date handling through `TV_DATE`.
- Fixed: Focus timer drift in background tabs using timestamp-based timing.
- Fixed: Task text and category rendering to prevent unsafe HTML injection, including imported data.
- Added: Task sorting by due date and priority.
- Added: Overdue and due-today indicators.
- Added: Undo delete functionality.
- Added: JSON data export and import.
- Added: Saved custom focus duration.

## Roadmap (Login / Cloud Sync)
All data access is handled through `storage.js` (`TV_STORE`). Future account support can be implemented by replacing the storage layer with an asynchronous adapter backed by Supabase or Firebase.

Planned improvements include login/signup, route protection, and per-user data security.

## Developer
**Smit Salunkhe**
