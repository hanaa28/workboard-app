"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isAuthEnabled } from "@/lib/config";
import {
  AuthRequiredError,
  DataSourceError,
  NotFoundError,
  getRepository,
} from "@/lib/data";
import { workLogInputSchema, type ActionResult, type WorkLog, type WorkLogInput } from "./schema";

/** Server Actions are public endpoints: re-check the session on every call. */
async function requireUser() {
  if (!isAuthEnabled) return;
  const session = await auth();
  if (!session?.user || session.error) throw new AuthRequiredError();
}

function toFailure(error: unknown): { ok: false; error: string } {
  if (
    error instanceof NotFoundError ||
    error instanceof AuthRequiredError ||
    error instanceof DataSourceError
  ) {
    return { ok: false, error: error.message };
  }
  console.error("Unexpected work log error", error);
  return { ok: false, error: "Something went wrong while saving to the workbook. Please try again." };
}

function validate(input: unknown) {
  const parsed = workLogInputSchema.safeParse(input);
  if (parsed.success) return { data: parsed.data } as const;

  const fieldErrors: Partial<Record<keyof WorkLogInput, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof WorkLogInput;
    fieldErrors[key] ??= issue.message;
  }
  return { failure: { ok: false, error: "Please fix the highlighted fields.", fieldErrors } } as const;
}

function refreshPages() {
  revalidatePath("/", "layout");
}

export async function createWorkLog(input: unknown): Promise<ActionResult<WorkLog>> {
  const result = validate(input);
  if (result.failure) return result.failure;
  try {
    await requireUser();
    const log = await (await getRepository()).create(result.data);
    refreshPages();
    return { ok: true, data: log };
  } catch (error) {
    return toFailure(error);
  }
}

export async function updateWorkLog(id: number, input: unknown): Promise<ActionResult<WorkLog>> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Invalid entry." };
  const result = validate(input);
  if (result.failure) return result.failure;
  try {
    await requireUser();
    const log = await (await getRepository()).update(id, result.data);
    refreshPages();
    return { ok: true, data: log };
  } catch (error) {
    if (error instanceof NotFoundError) refreshPages();
    return toFailure(error);
  }
}

export async function deleteWorkLog(id: number): Promise<ActionResult> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Invalid entry." };
  try {
    await requireUser();
    await (await getRepository()).remove(id);
    refreshPages();
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof NotFoundError) refreshPages();
    return toFailure(error);
  }
}
