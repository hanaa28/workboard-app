"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import {
  AuthRequiredError,
  DataSourceError,
  NotFoundError,
  getSharedWorkbookStore,
  type SharedWorkbook,
} from "@/lib/data";
import type { ActionResult } from "./schema";

const shareUrlSchema = z
  .string({ error: "Paste a share link" })
  .trim()
  .min(1, { error: "Paste a share link" })
  .url({ error: "That doesn't look like a link" })
  .refine((value) => value.startsWith("https://"), { error: "Share links start with https://" });

async function requireUser() {
  const session = await auth();
  if (!session?.user || session.error) throw new AuthRequiredError();
}

function toFailure(error: unknown): { ok: false; error: string } {
  if (error instanceof NotFoundError || error instanceof AuthRequiredError || error instanceof DataSourceError) {
    return { ok: false, error: error.message };
  }
  console.error("Unexpected shared workbook error", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Adds a teammate's workbook (by its OneDrive/SharePoint share link) to "Shared with me". */
export async function addSharedWorkbook(shareUrl: unknown): Promise<ActionResult<SharedWorkbook>> {
  const parsed = shareUrlSchema.safeParse(shareUrl);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    await requireUser();
    const workbook = await (await getSharedWorkbookStore()).add(parsed.data);
    revalidatePath("/shared", "layout");
    return { ok: true, data: workbook };
  } catch (error) {
    return toFailure(error);
  }
}

/** Removes a workbook from the user's list. The file itself is untouched. */
export async function removeSharedWorkbook(id: unknown): Promise<ActionResult> {
  if (typeof id !== "string" || id.length === 0) return { ok: false, error: "Invalid workbook." };
  try {
    await requireUser();
    await (await getSharedWorkbookStore()).remove(id);
    revalidatePath("/shared", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toFailure(error);
  }
}
