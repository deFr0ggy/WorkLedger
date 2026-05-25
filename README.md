# WorkLedger

**A sleek offline work tracking dashboard powered by JSON.**

WorkLedger is a single-screen task and work-item tracker designed for people who want the speed of a local tool without losing structure. It runs directly in the browser, works offline, autosaves changes, and can keep a durable `.json` copy of your work on your machine.

## What It Does

WorkLedger gives you one focused command center for managing work:

- Create, edit, delete, filter, and prioritize work items.
- Track items across `Pending`, `In Progress`, `Complete`, and `Blocked`.
- Add details, owners, deadlines, notes, tags, priorities, and folders.
- Drag work cards between status columns.
- Drag work cards onto folders to regroup them.
- Highlight deadlines that are due soon or overdue.
- Generate filtered work reports and save them as PDF through the browser print dialog.
- Import and export all work data as JSON.
- Autosave every change.

## Project Files

```text
.
|-- index.html             # App shell and UI structure
|-- styles.css             # Visual design and responsive layout
|-- app.js                 # Task logic, autosave, filters, drag/drop, reports
|-- workledger-data.json   # Optional JSON data file for disk autosave
`-- README.md              # Project guide
```

## How To Run

Open `index.html` in a browser:

```text
file:///Users/frogman/Documents/New%20project/index.html
```

No install step is required. No internet connection is required.

## Recommended Browser

Use **Google Chrome** or **Microsoft Edge** for the full experience.

These browsers support direct file autosave through the File System Access API. Safari and Firefox can still run the app, but they may require manual `Export JSON` backups instead of live disk autosave.

## Saving Data

WorkLedger uses two save layers:

1. **Browser autosave**

   Every change is saved to browser storage automatically.

2. **JSON file autosave**

   Click `Autosave file`, choose or create a `.json` file, and WorkLedger will write changes to that file when your browser supports direct file access.

For portable backups, use `Export JSON`.

## Core Workflow

1. Click `New work item`.
2. Fill in the details in the right-side Work Item panel.
3. The item is created and autosaved as soon as you start entering details, or when you click `Save item`.
4. Use the board to track progress.
5. Use folders, filters, tags, priorities, and deadlines to keep work organized.
6. Generate reports when you need a snapshot of completed, pending, blocked, overdue, or due-soon work.

## Reports

Click `Generate report` to create a report from your current work data. You can filter report scope by:

- All tasks
- Pending
- In progress
- Complete
- Blocked
- Overdue
- Due soon

Use `Print / save PDF` to export the report as a PDF.

## Offline First

WorkLedger is intentionally simple to deploy:

- No server required
- No database required
- No account required
- No cloud dependency
- No package installation

Your data stays local unless you choose to move or share the exported JSON file.

## Tested Functionality

The app has been live-tested in Chrome for:

- Initial page load
- New work item creation
- Blank new-item draft state
- Autosave behavior
- Editing and deleting work items
- Folder creation and deletion
- Moving work items between folders
- Search and filtering
- Report generation
- Runtime console errors

## Notes

- Keep a regular exported JSON backup if the work is important.
- If changes do not appear immediately after an update, refresh the browser tab.
- If direct file autosave is unavailable, use `Export JSON` as your durable backup path.
