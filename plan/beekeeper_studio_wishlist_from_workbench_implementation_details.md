# Beekeeper Studio “Workbench-style” Wishlist

> A practical, implementation-oriented checklist for Beekeeper Studio feature requests that commonly come up for people migrating from **MySQL Workbench**.

---

## 1) Multiple results per run (Result 1 / Result 2 / … tabs)

### What users want (Workbench behavior)
- Run a script with multiple `SELECT`s (or run similar queries repeatedly) and get **separate result tabs** you can click between.
- Keep prior results around for comparison without copy/paste.

### Proposed UX
- When execution returns **N result sets**, create a **Results container** with:
  - Tab strip: `Result 1`, `Result 2`, … (and optionally `Messages`)
  - Each tab contains its own data grid, row count, execution time.
- Provide an option:
  - **Replace results on rerun** (default) vs **Append new results**.

### Implementation details
- **Parser / statement splitter**
  - Split editor content into statements safely (handle `;` inside strings, comments, procedures).
  - Prefer existing SQL parser library or driver capability.
  - Determine *runnable* statements for:
    - Run All
    - Run Selection
    - Run Current Statement (under cursor)
- **Driver execution & multi-result retrieval**
  - Ensure DB driver is configured for multi-statement execution (MySQL requires client flags depending on driver).
  - Iterate result sets:
    - Retrieve rows + column metadata per set.
    - Retrieve affected rows / warnings for non-SELECT statements into `Messages`.
- **UI data structures**
  - `ExecutionRun` object:
    - `runId`, `timestamp`, `statements[]`, `resultSets[]`, `messages[]`
  - `ResultSet` object:
    - `resultId`, `columns[]`, `rows[] (paged)`, `rowCount`, `timing`, `statementIndex`
- **Performance**
  - Default to **pagination/virtualized grid**; do not load huge results into memory.
  - Add per-result cap + “Load more” / “Download CSV”.
- **Edge cases**
  - Mixed statements: `SELECT`, `UPDATE`, `SELECT` → show 2 result tabs + messages.
  - Errors mid-script: stop execution by default; optional “continue on error”.

### Acceptance criteria
- Running two `SELECT`s yields two clickable results without losing the first.
- Rerun preserves tab behavior (replace/append as configured).

---

## 2) “Run current statement” (under cursor) + “Run selection” (safe defaults)

### What users want
- Workbench-like ergonomics:
  - Cursor inside a statement → **run only that statement**.
  - Highlight text → **run only the selection**.
- Safer than running whole editor by accident.

### Proposed UX
- Toolbar buttons / shortcuts:
  - **Run Current** (primary)
  - Run Selection
  - Run All
- Clear status line showing: “Executing: Current / Selection / All”

### Implementation details
- **Current statement detection**
  - From cursor position, find nearest statement boundaries using parser-aware scanning.
  - Must respect:
    - SQL comments
    - strings
    - delimiter changes (procedures)
- **Selection execution**
  - If selection contains multiple statements, treat like script (and integrate with multi-result tabs above).
- **Safety controls**
  - If statement is `UPDATE/DELETE` without `WHERE`, show confirmation (optional setting).
  - Configurable “Read-only mode” per connection.

### Acceptance criteria
- Cursor-based execution is reliable even with comments and multiline statements.

---

## 3) Inline edit in query results grid (not only table “Data” view)

### What users want
- Click a cell in `SELECT ...` results → edit → apply.

### Constraints (reality)
- Inline edit is only safely possible when Beekeeper can uniquely identify the underlying row(s).

### Proposed UX
- When result is editable:
  - Cells become editable (or an “Edit” toggle).
  - Show “Pending changes” bar with **Apply / Revert**.
- When not editable:
  - Show tooltip: “Result not editable (no primary key / derived columns / join). Open table Data view to edit.”

### Implementation details
- **Detect editability**
  - Editable if:
    - Single base table OR result columns map 1:1 to a single table
    - Primary key (or unique key) columns included in result
    - No aggregation (`GROUP BY`), no computed columns without mapping
  - For joins: either disable or support limited cases with explicit key mapping.
- **Change tracking**
  - Maintain `dirtyCells` keyed by `(resultId, rowKey, column)`.
  - Track original values for revert.
- **Generate SQL safely**
  - Use parameterized queries:
    - `UPDATE table SET col=? WHERE pk1=? AND pk2=?`.
  - Prefer optimistic concurrency option:
    - add original values to `WHERE` to avoid overwriting unseen changes (optional).
- **Transaction behavior**
  - Apply as a transaction per result tab.
  - Option: auto-commit vs manual commit.

### Acceptance criteria
- Simple `SELECT * FROM table` allows edits when PK exists.
- Non-editable results clearly explain why.

---

## 4) Connection context isolation per editor tab

### What users want
- Each editor tab “remembers”:
  - which connection
  - which database/schema
  - its session settings
- Switching database for one tab shouldn’t break other tabs.

### Implementation details
- **Session per tab**
  - Each editor tab holds:
    - `connectionId`
    - `schema`
    - `sessionId` (or dedicated pooled connection)
  - On tab activation, ensure correct `USE schema` and session variables.
- **Pooling**
  - Maintain a pool per connection; bind a single pooled connection to a tab while active.
  - Reconnect gracefully if dropped.

### Acceptance criteria
- Open 2 tabs on same server with different schemas; switching one doesn’t change the other.

---

## 5) Open same table in multiple tabs with independent filters/sorts

### What users want
- Compare two filtered views of the same table side-by-side.

### Implementation details
- Treat each “table data view” as an instance:
  - `tableViewId`, `table`, `filters`, `sort`, `pagination`, `visibleColumns`
- Allow “Duplicate Tab” for any data view.
- Preserve filters in workspace restore.

### Acceptance criteria
- Open `orders` twice, apply different filters, both remain stable.

---

## 6) Improved workspace restore + tab persistence controls

### What users want
- Predictable startup:
  - restore last workspace (optional)
  - don’t resurrect closed tabs
  - don’t lose unsaved SQL

### Proposed UX
- Settings:
  - Restore last session: On/Off
  - Reopen last connections: On/Off
  - Autosave unsaved SQL: On/Off

### Implementation details
- Persist workspace state:
  - open tabs list + their type (editor/table)
  - unsaved SQL buffers
  - connection/schema per tab
  - result history (optional, capped)
- Implement tab lifecycle:
  - closed tabs removed from restore list immediately
  - crash recovery file separate from normal persistence

### Acceptance criteria
- Closing a tab means it does not come back unless user opts in.

---

## 7) Script output “Messages” pane: affected rows, warnings, errors per statement

### What users want
- Workbench-style feedback:
  - per statement status
  - affected rows
  - warnings
  - execution time

### Implementation details
- Maintain `StatementExecution` records:
  - statement text (or hash)
  - start/end time
  - status (ok/error)
  - affected rows
  - warnings count
  - error message
- UI: expandable list, click to jump to statement location.

### Acceptance criteria
- Running a script produces a readable audit trail without digging into logs.

---

# Prioritization (suggested)
1. **Run Current / Selection** (safety + immediate workflow win)
2. **Multiple result tabs** (biggest Workbench parity gap)
3. **Messages pane per statement** (debuggability)
4. **Connection context per tab** (reduces confusion)
5. **Inline edit in query results** (nice-to-have but complex)
6. **Multi table tabs + workspace restore polish**

---

# Notes for maintainers
- These features are interrelated: a robust statement parser + execution model unlocks **Run Current**, **multi-results**, and **messages** with less duplicated work.
- For MySQL specifically, verify driver/connection flags required for multi-statements and multi-result iteration.

