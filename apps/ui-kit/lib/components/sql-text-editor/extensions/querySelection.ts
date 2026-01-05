import _ from "lodash";
import { Extension, StateField, StateEffect } from "@codemirror/state";
import { EditorView, Decoration, DecorationSet } from "@codemirror/view";
import { identify, Options } from "sql-query-identifier";
import { IdentifyResult, ParamTypes } from "sql-query-identifier/lib/defines";
// Utility function from entity-list/sql_tools
function isTextSelected(
  textStart: number,
  textEnd: number,
  selectionStart: number,
  selectionEnd: number
) {
  const cursorMin = Math.min(selectionStart, selectionEnd);
  const cursorMax = Math.max(selectionStart, selectionEnd);
  const queryMin = Math.min(textStart, textEnd);
  const queryMax = Math.max(textStart, textEnd);
  if (
    (cursorMin >= queryMin && cursorMin <= queryMax) ||
    (cursorMax > queryMin && cursorMax <= queryMax) ||
    (cursorMin <= queryMin && cursorMax >= queryMax)
  ) {
    return true;
  }
  return false;
}

export interface QuerySelectionChangeParams {
  queries: IdentifyResult[];
  selectedQuery: IdentifyResult;
}

interface QuerySelectionState {
  queries: IdentifyResult[];
  selectedQueryIndex: number;
  selectedQueryPosition: { from: number; to: number } | null;
  decorations: DecorationSet;
}

// Effects for updating the state
const setDialectEffect = StateEffect.define<Options["dialect"]>();
const setParamTypesEffect = StateEffect.define<Options["paramTypes"]>();
const setCallbackEffect = StateEffect.define<(params: QuerySelectionChangeParams) => void>();

// State for storing dialect and callback
const dialectState = StateField.define<Options["dialect"]>({
  create: () => "generic",
  update: (value, tr) => {
    for (const effect of tr.effects) {
      if (effect.is(setDialectEffect)) {
        return effect.value || "generic";
      }
    }
    return value;
  }
});

const paramTypeState = StateField.define<Options["paramTypes"]>({
  create: () => null,
  update: (value, tr) => {
    for (const effect of tr.effects) {
      if (effect.is(setParamTypesEffect)) {
        return effect.value
      }
    }
    return value;
  }
})

const callbackState = StateField.define<((params: QuerySelectionChangeParams) => void) | null>({
  create: () => null,
  update: (value, tr) => {
    for (const effect of tr.effects) {
      if (effect.is(setCallbackEffect)) {
        return effect.value;
      }
    }
    return value;
  }
});

function getSelectedQueryPosition(
  queries: IdentifyResult[],
  selectedQueryIndex: number
) {
  const selectedQuery = queries[selectedQueryIndex];
  if (!selectedQuery || !queries) {
    return null;
  }
  const qi = selectedQueryIndex;
  const previousQuery = qi === 0 ? null : queries[qi - 1];
  // adding 1 to account for semicolon
  const start = previousQuery ? previousQuery.end + 1 : 0;
  const end = selectedQuery.end;

  return {
    from: start,
    to: end + 1,
  };
}

function getSelectedQueryIndex(
  queries: IdentifyResult[],
  cursorIndex: number,
  cursorIndexAnchor: number
) {
  if (!queries.length) return -1;

  // 1. If text is selected, find if it overlaps with any query
  if (cursorIndex !== cursorIndexAnchor) {
    for (let i = 0; i < queries.length; i++) {
      const isSelected = isTextSelected(
        queries[i].start,
        queries[i].end,
        cursorIndexAnchor,
        cursorIndex
      );
      if (isSelected) return i;
    }
  }

  // 2. Exact match (cursor is inside a query)
  for (let i = 0; i < queries.length; i++) {
    if (cursorIndex >= queries[i].start && cursorIndex <= queries[i].end + 1) {
      return i;
    }
  }

  // 3. Before the first query
  if (cursorIndex < queries[0].start) return 0;

  // 4. After the last query
  if (cursorIndex > queries[queries.length - 1].end) return queries.length - 1;

  // 5. Between two queries - prefer the previous one
  for (let i = 0; i < queries.length - 1; i++) {
    if (cursorIndex > queries[i].end && cursorIndex < queries[i + 1].start) {
      return i;
    }
  }

  return -1;
}

function splitQueries(queryText: string, dialect: Options["dialect"], paramTypes: ParamTypes): IdentifyResult[] {
  if (_.isEmpty(queryText.trim())) {
    return [];
  }

  // Handle MySQL DELIMITER
  const d = dialect as string;
  if (d === 'mysql' || d === 'mariadb') {
    const results: IdentifyResult[] = [];
    let currentDelimiter = ';';
    
    // Regex to find DELIMITER commands
    const delimiterRegex = /(?:^|\s)DELIMITER\s+(\S+)/gi;
    let match;
    let currentPos = 0;

    while ((match = delimiterRegex.exec(queryText)) !== null) {
      const matchIndex = match.index;
      const matchText = match[0];
      const newDelimiter = match[1];

      // Process the text BEFORE the DELIMITER command
      const textBefore = queryText.slice(currentPos, matchIndex);
      if (textBefore.trim()) {
        results.push(...splitByDelimiter(textBefore, currentDelimiter, dialect, currentPos, paramTypes));
      }

      // Add the DELIMITER command itself as a result
      results.push({
        start: matchIndex,
        end: matchIndex + matchText.length - 1,
        text: matchText.trim(),
        type: 'DELIMITER' as any,
        executionType: 'UNKNOWN' as any,
        parameters: [],
        tables: []
      });

      currentDelimiter = newDelimiter;
      currentPos = matchIndex + matchText.length;
    }

    const remainingText = queryText.slice(currentPos);
    if (remainingText.trim()) {
      results.push(...splitByDelimiter(remainingText, currentDelimiter, dialect, currentPos, paramTypes));
    }

    return results;
  }

  return identify(queryText, { strict: false, dialect, paramTypes });
}

function splitByDelimiter(text: string, delimiter: string, dialect: any, offset: number, paramTypes: ParamTypes): IdentifyResult[] {
  if (delimiter === ';') {
    const results = identify(text, { strict: false, dialect, paramTypes });
    return results.map(r => ({
      ...r,
      start: r.start + offset,
      end: r.end + offset
    }));
  }

  const results: IdentifyResult[] = [];
  const parts = text.split(delimiter);
  let currentOffset = offset;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i < parts.length - 1) {
      if (part.trim()) {
        results.push({
          start: currentOffset,
          end: currentOffset + part.length + delimiter.length - 1,
          text: part.trim(),
          type: 'UNKNOWN' as any,
          executionType: 'UNKNOWN' as any,
          parameters: [],
          tables: []
        });
      }
      currentOffset += part.length + delimiter.length;
    } else {
      if (part.trim()) {
        results.push({
          start: currentOffset,
          end: currentOffset + part.length - 1,
          text: part.trim(),
          type: 'UNKNOWN' as any,
          executionType: 'UNKNOWN' as any,
          parameters: [],
          tables: []
        });
      }
    }
  }

  return results;
}

// State field that manages query selection
const querySelectionState = StateField.define<QuerySelectionState>({
  create: () => ({
    queries: [],
    selectedQueryIndex: -1,
    selectedQueryPosition: null,
    decorations: Decoration.none,
  }),

  update: (state, tr) => {
    const dialect = tr.state.field(dialectState);
    const paramTypes = tr.state.field(paramTypeState);
    const callback = tr.state.field(callbackState);

    // Get cursor positions
    const cursor = tr.state.selection.main;
    const cursorIndex = cursor.head;
    const cursorIndexAnchor = cursor.anchor;

    // Split queries
    const queries = splitQueries(tr.state.doc.toString(), dialect, paramTypes);
    const selectedQueryIndex = getSelectedQueryIndex(
      queries,
      cursorIndex,
      cursorIndexAnchor
    );
    const selectedQueryPosition = getSelectedQueryPosition(
      queries,
      selectedQueryIndex
    );

    // Check if anything changed
    if (
      _.isEqual(queries, state.queries) &&
      _.isEqual(selectedQueryIndex, state.selectedQueryIndex) &&
      _.isEqual(selectedQueryPosition, state.selectedQueryPosition)
    ) {
      return state;
    }

    // Create decorations for highlighting
    let decorations = Decoration.none;
    if (queries && queries.length >= 2 && selectedQueryPosition) {
      const mark = Decoration.mark({
        class: "cm-query-highlight",
      });
      decorations = Decoration.set([
        mark.range(selectedQueryPosition.from, selectedQueryPosition.to)
      ]);
    }

    // Call the callback if provided
    if (callback && queries[selectedQueryIndex]) {
      callback({
        queries,
        selectedQuery: queries[selectedQueryIndex],
      });
    }

    return {
      queries,
      selectedQueryIndex,
      selectedQueryPosition,
      decorations,
    };
  },

  provide: f => EditorView.decorations.from(f, state => state.decorations)
});

// Extension factory function
export function querySelection(
  dialect?: Options["dialect"],
  paramTypes?: Options["paramTypes"],
  onQuerySelectionChange?: (params: QuerySelectionChangeParams) => void
): Extension {
  return [
    dialectState,
    paramTypeState,
    callbackState,
    querySelectionState,
    EditorView.updateListener.of((update) => {
      if (update.docChanged || update.selectionSet) {
        // Trigger state update by dispatching effects
        const effects = [];
        if (update.view.state.field(dialectState) !== dialect) {
          effects.push(setDialectEffect.of(dialect));
        }
        if (update.view.state.field(paramTypeState) !== paramTypes) {
          effects.push(setParamTypesEffect.of(paramTypes));
        }
        if (update.view.state.field(callbackState) !== onQuerySelectionChange) {
          effects.push(setCallbackEffect.of(onQuerySelectionChange));
        }

        if (effects.length > 0) {
          update.view.dispatch({ effects });
        }
      }
    }),
  ];
}
