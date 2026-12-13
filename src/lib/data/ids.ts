/** Pure helpers for the workbook's `ID` column. Shared by every data source. */

/** Next free ID: one more than the highest ID ever present (IDs are never reused while the max row exists). */
export function nextId(ids: ReadonlyArray<number | null>): number {
  let max = 0;
  for (const id of ids) if (id !== null && id > max) max = id;
  return max + 1;
}

/** Position of the row with this ID, or -1 when it no longer exists. */
export function findRowById(ids: ReadonlyArray<number | null>, id: number): number {
  return ids.indexOf(id);
}

/**
 * Gives every non-blank row a unique ID. Rows added straight in Excel (no ID) and
 * copy-pasted rows (duplicate ID) get fresh IDs; the first occurrence of an ID keeps it.
 * Returns the full ID list and the positions that changed.
 */
export function assignMissingIds(
  ids: ReadonlyArray<number | null>,
  blank: ReadonlyArray<boolean>,
): { ids: (number | null)[]; changed: number[] } {
  const result = [...ids];
  const changed: number[] = [];
  const seen = new Set<number>();
  let next = nextId(ids);

  result.forEach((id, i) => {
    if (blank[i]) return;
    if (id === null || seen.has(id)) {
      result[i] = next++;
      changed.push(i);
    } else {
      seen.add(id);
    }
  });

  return { ids: result, changed };
}
