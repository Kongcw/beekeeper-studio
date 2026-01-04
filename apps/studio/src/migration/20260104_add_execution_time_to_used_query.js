export default {
  name: "20260104_add_execution_time_to_used_query",
  async run(runner) {
    const query = `ALTER TABLE used_query ADD COLUMN executionTime INTEGER NULL`;
    await runner.query(query);
  }
}
