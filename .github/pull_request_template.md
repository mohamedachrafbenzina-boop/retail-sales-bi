## What this does
<!-- One or two sentences. -->

**Requirement:** R?
**ClickUp task:** <!-- paste the task link -->
**Done by:** <!-- your name -->

## How to test
1.

## Does this touch someone else's work?
<!-- Check "Who to tell" in docs/PROGRESS.md. Name the files and @mention the person. -->
- [ ] No
- [ ] Yes: …

## Checklist
- [ ] Backend and frontend both start (`uvicorn backend.main:app --reload`, `cd frontend; npm run dev`)
- [ ] `cd frontend; npm run lint; npm run build` pass
- [ ] New API routes use `Depends(require_roles(...))`; new pages are in `config/navigation.js`
- [ ] Every new data view has a loading skeleton, an empty state and readable errors; checked at phone width
- [ ] If the import changed: loading `data/generated/` into a fresh DB still matches `_manifest.json`
- [ ] `docs/PROGRESS.md` updated (what you built, where, what it affects)
- [ ] No passwords or `.env` committed
