import _ from 'lodash'
import { identify, Options } from 'sql-query-identifier'
import { IdentifyResult } from 'sql-query-identifier/lib/defines'
import { EntityFilter } from '@/store/models'
import { RoutineTypeNames } from "./models"
import { format } from 'sql-formatter'
import { Dialect, FormatterDialect } from '@/shared/lib/dialects/models'
import { ParamItems } from 'sql-formatter/lib/src/formatter/Params'

export function findCurrentQueryIndex(queries: IdentifyResult[], cursorOffset: number): number {
  if (!queries.length) return -1;

  // 1. Inside a query (including the trailing semicolon/delimiter)
  for (let i = 0; i < queries.length; i++) {
    if (cursorOffset >= queries[i].start && cursorOffset <= queries[i].end + 1) {
      return i;
    }
  }

  // 2. Before the first query
  if (cursorOffset < queries[0].start) return 0;

  // 3. After the last query
  if (cursorOffset > queries[queries.length - 1].end) return queries.length - 1;

  // 4. Between two queries - return the one it's "closest" to, but prefer the previous one
  // as that's often what users expect when they just finished typing a query.
  for (let i = 0; i < queries.length - 1; i++) {
    if (cursorOffset > queries[i].end && cursorOffset < queries[i + 1].start) {
      return i;
    }
  }

  return -1;
}

export function splitQueries(queryText: string, dialect: Options["dialect"], options: Options = { strict: false }): IdentifyResult[] {
  if (_.isEmpty(queryText.trim())) {
    return [];
  }

  const mergedOptions = { ...options, dialect };

  // Handle MySQL DELIMITER
  const d = dialect as string;
  if (d === 'mysql' || d === 'mariadb') {
    const results: IdentifyResult[] = [];
    let currentDelimiter = ';';
    
    // This is a simplified parser that handles DELIMITER commands
    // and splits queries based on the current active delimiter.
    
    // Regex to find DELIMITER commands (case insensitive, start of line or after semicolon/delimiter)
    const delimiterRegex = /(?:^|\s)DELIMITER\s+(\S+)/gi;
    let match;
    let currentPos = 0;

    // We'll iterate through the text, finding DELIMITER commands
    // and splitting everything in between using the active delimiter.
    
    while ((match = delimiterRegex.exec(queryText)) !== null) {
      const matchIndex = match.index;
      const matchText = match[0];
      const newDelimiter = match[1];

      // 1. Process the text BEFORE the DELIMITER command
      const textBefore = queryText.slice(currentPos, matchIndex);
      if (textBefore.trim()) {
        results.push(...splitByDelimiter(textBefore, currentDelimiter, dialect, currentPos, options));
      }

      // 2. Add the DELIMITER command itself as a result
      results.push({
        start: matchIndex,
        end: matchIndex + matchText.length - 1,
        text: matchText.trim(),
        type: 'DELIMITER' as any,
        executionType: 'UNKNOWN' as any,
        parameters: [],
        tables: []
      });

      // 3. Update state
      currentDelimiter = newDelimiter;
      currentPos = matchIndex + matchText.length;
    }

    // Process remaining text
    const remainingText = queryText.slice(currentPos);
    if (remainingText.trim()) {
      results.push(...splitByDelimiter(remainingText, currentDelimiter, dialect, currentPos, options));
    }

    return results;
  }

  return identify(queryText, mergedOptions);
}

function splitByDelimiter(text: string, delimiter: string, dialect: any, offset: number, options: Options): IdentifyResult[] {
  if (delimiter === ';') {
    const results = identify(text, { ...options, dialect });
    return results.map(r => ({
      ...r,
      start: r.start + offset,
      end: r.end + offset
    }));
  }

  // Custom delimiter splitting (e.g. // or $$)
  const results: IdentifyResult[] = [];
  const parts = text.split(delimiter);
  let currentOffset = offset;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    // If it's not the last part, it means we found a delimiter
    if (i < parts.length - 1) {
      if (part.trim()) {
        results.push({
          start: currentOffset,
          end: currentOffset + part.length + delimiter.length - 1,
          text: part.trim(), // Strip custom delimiter for execution
          type: 'UNKNOWN' as any,
          executionType: 'UNKNOWN' as any,
          parameters: [],
          tables: []
        });
      }
      currentOffset += part.length + delimiter.length;
    } else {
      // Last part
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

// can only have positional params OR non-positional
export function canDeparameterize(params: string[]) {
  return !(params.includes('?') && params.some((val) => val != '?'));
}

export function convertParamsForReplacement(placeholders: string[], values: string[]): ParamItems | string[] {
  if (placeholders.includes('?')) {
    return values;
  } else {
    // TODO (@day): this might not work with quoted params
    // this will need to be more complex if we allow truly custom params
    return placeholders.reduce((obj, val, index) => {
      obj[val.slice(1)] = values[index];
      return obj;
    }, {});
  }
}

export function deparameterizeQuery(queryText: string, dialect: Dialect, params: ParamItems | string[], paramTypes: Options["paramTypes"]) {
  if (dialect === 'redis') {
    // formatting breaks redis multi-line command execution
    return queryText;
  }
  // for if we want custom params in the future
  // paramTypes.custom = paramTypes.custom.map((reg: string) => ({ regex: reg }));
  const result = format(queryText, {
    language: FormatterDialect(dialect),
    paramTypes,
    params
  });
  return result;
}

export function entityFilter(rawTables: any[], allFilters: EntityFilter) {
  const tables = rawTables.filter((table) => {
    return (table.entityType === 'table' && allFilters.showTables &&
      ((table.parenttype != 'p' && !allFilters.showPartitions) || allFilters.showPartitions)) ||
      (table.entityType === 'view' && allFilters.showViews) ||
      (table.entityType === 'materialized-view' && allFilters.showViews) ||
      (Object.keys(RoutineTypeNames).includes(table.type) && allFilters.showRoutines)
  })

  const { filterQuery } = allFilters
  if (!filterQuery) {
    return tables
  }
  const startsWithFilter = _(tables)
    .filter((item) => _.startsWith(item.name.toLowerCase(), filterQuery.toLowerCase()))
    .value()
  const containsFilter = _(tables)
    .difference(startsWithFilter)
    .filter((item) => item.name.toLowerCase().includes(filterQuery.toLowerCase()))
    .value()
  return _.concat(startsWithFilter, containsFilter)
}

// a function that takes in a string and a dialect,
// if the string is determined to be most likely a query and it is quoted, we remove the quotes,
// else we just return the trimmed query
export function removeQueryQuotes(possibleQuery: string, dialect: any): string {
  // ensure there's no leading/trailing whitespace before we make our checks
  possibleQuery = possibleQuery.trim();

  const quotes = ["'", '"', '`'];
  const first = possibleQuery[0], last = possibleQuery[possibleQuery.length - 1];
  const isQuoted = quotes.includes(first) && quotes.includes(last) && first === last;
  const unquotedQuery = possibleQuery.slice(1, possibleQuery.length - 1);

  // if the query is quoted and we can identify at least one valid sql statement, we'll unquote it.
  if (isQuoted && identify(unquotedQuery, { strict: false, dialect })?.some((res) => res.type != 'UNKNOWN')) {
    return unquotedQuery;
  }

  return possibleQuery;
}

export function isTextSelected(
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

