// Whether an output is a deliverable (listed in Outcomes once approved) or working material kept on
// its task. Early applies the same rule to fill its outputKind column (backend early-teams outputs);
// both repositories test the shared examples in test/output-kind.test.mjs.

/**
 * A working output: one whose record says `outputKind: "working"`. A record with any other
 * outputKind is a deliverable. An older record without the field is working when its title names a
 * handoff or intermediate result, or its category is tasks, handoffs or workspaces.
 */
export function isWorkingOutput(record, category) {
  if (record.outputKind !== undefined) return record.outputKind === 'working';
  return /\b(?:hand[ -]?offs?|intermediate)\b/i.test(record.title) ||
    /^(?:tasks?|hand-?offs?|workspaces?)$/i.test(category);
}

/** An output's kind, `deliverable` or `working`, with its category key as its category. */
export const outputKindOf = (record, category = record.categoryKey) =>
  isWorkingOutput(record, category) ? 'working' : 'deliverable';
