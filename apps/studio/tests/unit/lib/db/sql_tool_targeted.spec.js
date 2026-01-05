import { splitQueries, findCurrentQueryIndex } from "../../../../src/lib/db/sql_tools";

describe("Enhanced Query Splitter", () => {
  it("should handle MySQL DELIMITER", () => {
    const sql = `
DELIMITER //
CREATE PROCEDURE foo()
BEGIN
  SELECT 1;
END //
DELIMITER ;
SELECT 2;
    `.trim();
    
    const result = splitQueries(sql, 'mysql');
    expect(result.length).toBe(4);
    expect(result[0].type).toBe('DELIMITER');
    expect(result[1].text).toContain("CREATE PROCEDURE");
    expect(result[1].text).not.toContain("//"); // Should be stripped
    expect(result[2].type).toBe('DELIMITER');
    expect(result[3].text).toBe("SELECT 2;");
  });

  it("should handle comments between queries correctly for offsets", () => {
     const sql = "SELECT 1;\n-- comment\nSELECT 2;";
     const result = splitQueries(sql, 'mysql');
     expect(result.length).toBe(2);
  })
});

describe("Current Query Identification", () => {
  const sql = "SELECT 1;  \n  -- comment\nSELECT 2;";
  const queries = splitQueries(sql, 'mysql');

  it("identifies query when cursor is inside", () => {
    expect(findCurrentQueryIndex(queries, 3)).toBe(0); // Inside SELECT 1
    expect(findCurrentQueryIndex(queries, 25)).toBe(1); // Inside SELECT 2
  });

  it("identifies query when cursor is on semicolon", () => {
    expect(findCurrentQueryIndex(queries, 8)).toBe(0); // On ; of SELECT 1
  });

  it("identifies nearest query in whitespace", () => {
    expect(findCurrentQueryIndex(queries, 10)).toBe(0); // After SELECT 1
    expect(findCurrentQueryIndex(queries, 15)).toBe(0); // On comment between
  });

  it("identifies last query when cursor is at end", () => {
    expect(findCurrentQueryIndex(queries, 100)).toBe(1);
  });

  it("identifies first query when cursor is at start", () => {
    expect(findCurrentQueryIndex(queries, 0)).toBe(0);
  });
});
