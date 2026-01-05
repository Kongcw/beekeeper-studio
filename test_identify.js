const { identify } = require('sql-query-identifier');

const queries = [
  'SELECT 1;',
  'DELIMITER //\nCREATE PROCEDURE foo() BEGIN SELECT 1; END //\nDELIMITER ;',
  'SELECT 1;\n-- comment\nSELECT 2;',
  'SELECT 1; /* comment */ SELECT 2;'
];

queries.forEach((q, i) => {
  console.log(`Test ${i + 1}: ${q}`);
  try {
    const result = identify(q, { strict: false });
    console.log(JSON.stringify(result, null, 2));
  } catch (e) {
    console.log(`Error: ${e.message}`);
  }
  console.log('---');
});
