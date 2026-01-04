# Spec: Inline Table Editing for Query Results

## Overview
Enable users to edit query results directly within the result table. This feature will allow for a more interactive data management experience, similar to the existing "Table View" but available for any query results that can be mapped back to a table.

## Requirements

### 1. Editable UI in ResultTable
- The cells in the `ResultTable.vue` component should be editable (via double-click, consistent with `TableTable.vue`).
- Only cells that belong to a result set with a known `tableName` should be editable.
- Visual feedback (e.g., a background color change) should indicate which cells have been modified but not yet applied.

### 2. Pending Edits Management
- A new state should be introduced to track pending edits within `ResultTable.vue` or `TabQueryEditor.vue`.
- Edits should be tracked as a list of changes, each including:
    - Table name and schema.
    - Column name.
    - New value.
    - Old value (for concurrency/safety).
    - Primary key values (if available) to identify the row.

### 3. Review & Apply Flow
- An "Apply" button should appear in the `QueryEditorStatusBar.vue` or as a floating action when edits are pending.
- Clicking "Apply" should open a "Review Changes" modal.
- The modal must:
    - List all pending changes.
    - Show the exact `UPDATE` SQL statements that will be executed.
    - Provide a "Copy to Clipboard" button for the generated SQL.
    - Provide a "Confirm" button to execute the changes.
    - Provide a "Cancel" button to go back to editing.

### 4. SQL Generation
- The system should generate standard `UPDATE` statements.
- If primary keys are known for the result set, they should be used in the `WHERE` clause.
- If primary keys are NOT known, the system should either:
    - Disable editing for that result set (safest).
    - Or, prompt the user that a primary key is required for updates.

### 5. Persistence
- Upon confirmation, the generated SQL should be executed using the current connection.
- After successful execution, the query should optionally be re-run to refresh the results, or the UI should be updated to reflect the successful application of changes.

## Technical Considerations
- `ResultTable.vue` uses Tabulator. We can leverage Tabulator's built-in editing features.
- SQL generation logic should be centralized (potentially reusing/extending existing logic in `TableTable.vue` or database clients).
- We need to ensure that the `ResultTable` receives enough metadata (table name, schema, and ideally primary keys) to make updates possible.
