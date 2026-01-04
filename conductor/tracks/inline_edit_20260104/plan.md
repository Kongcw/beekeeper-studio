# Plan: Implement Inline Table Editing for Query Results

## Phase 1: Research & UI Preparation
- [ ] Task: Analyze metadata availability in `ResultTable.vue`. Verify if `result.tableName` and primary key info are consistently present for simple queries.
- [ ] Task: Enable Tabulator editing in `ResultTable.vue` for identified tables.
- [ ] Task: Implement visual styling for edited cells (consistent with `TableTable.vue`).
- [ ] Task: Conductor - User Manual Verification 'Research & UI Preparation' (Protocol in workflow.md) [checkpoint: ]

## Phase 2: State Management & Pending Edits
- [ ] Task: Implement a mechanism to track pending edits in `ResultTable.vue`.
- [ ] Task: Add an "Apply" button to `QueryEditorStatusBar.vue` that shows the count of pending changes.
- [ ] Task: Implement a "Discard Changes" feature to revert all pending edits in the UI.
- [ ] Task: Conductor - User Manual Verification 'State Management & Pending Edits' (Protocol in workflow.md) [checkpoint: ]

## Phase 3: SQL Generation & Review UI
- [ ] Task: Create a `ReviewChangesModal.vue` component to display generated SQL.
- [ ] Task: Implement SQL generation logic that maps Tabulator edits to `UPDATE` statements.
- [ ] Task: Add "Copy to Clipboard" functionality to the `ReviewChangesModal.vue`.
- [ ] Task: Conductor - User Manual Verification 'SQL Generation & Review UI' (Protocol in workflow.md) [checkpoint: ]

## Phase 4: Execution & Feedback
- [ ] Task: Implement the execution logic for the generated `UPDATE` statements.
- [ ] Task: Handle success/error feedback after applying changes.
- [ ] Task: Refresh the result table or update local state after successful application.
- [ ] Task: Conductor - User Manual Verification 'Execution & Feedback' (Protocol in workflow.md) [checkpoint: ]
