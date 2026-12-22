// Declares the list of values of a closed set of the generated types (src/api/schema.d.ts) as a
// runtime constant. It does not compile if the list has a value the schema lacks or lacks one
// the schema has, so the list and the type cannot drift apart when core changes.
export function closedList<Schema extends string>() {
  return <const List extends readonly Schema[]>(
    list: List & ([Schema] extends [List[number]] ? unknown : never),
  ): List => list;
}
