import type { Command } from "commander";
import { contextFromCommand, confirmDestructive, splitList } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { formatCount, truncate } from "../../ui/format.js";
import { UsageError } from "../../core/errors.js";

interface Category {
  id: string;
  name: string;
  parentId?: string | null;
  objectCount?: number;
  children?: Category[];
}

function flatten(cats: Category[], depth = 0, acc: Array<{ c: Category; depth: number }> = []) {
  for (const c of cats) {
    acc.push({ c, depth });
    if (c.children?.length) flatten(c.children, depth + 1, acc);
  }
  return acc;
}

export function registerCategories(program: Command): void {
  const cats = program.command("categories").description("Manage categories and categorize objects");

  cats
    .command("list")
    .alias("ls")
    .description("List categories as a tree")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ categories: Category[] } | Category[]>("/categories");
      const items = Array.isArray(res) ? res : (res.categories ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No categories yet.");
        ctx.out.line(
          renderTable(
            ["Name", "Objects", "ID"],
            flatten(items).map(({ c, depth }) => [
              `${"  ".repeat(depth)}${depth ? "└ " : ""}${c.name}`,
              formatCount(c.objectCount ?? 0),
              truncate(c.id, 36),
            ]),
          ),
        );
      });
    });

  cats
    .command("create <name>")
    .description("Create a category (optionally nested)")
    .option("--parent <id>", "parent category id")
    .action(async (name: string, opts: { parent?: string }) => {
      const ctx = contextFromCommand();
      const c = await ctx.client().post<Category>("/categories", {
        body: { name, ...(opts.parent ? { parentId: opts.parent } : {}) },
      });
      ctx.out.data(c, () => ctx.out.success(`Created category "${c.name}" (${c.id}).`));
    });

  cats
    .command("rm <id>")
    .alias("delete")
    .description("Delete a category")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete category ${id}?`, opts.yes);
      const res = await ctx.client().del(`/categories/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Category ${id} deleted.`));
    });

  cats
    .command("set <objectId>")
    .description("Replace the categories on an object (by category id)")
    .requiredOption("--categories <ids>", "comma-separated category IDs")
    .action(async (objectId: string, opts: { categories: string }) => {
      const ctx = contextFromCommand();
      const categoryIds = splitList(opts.categories);
      if (!categoryIds) throw new UsageError("Provide at least one category id via --categories.");
      const res = await ctx.client().put(`/objects/${objectId}/categories`, { body: { categoryIds } });
      ctx.out.data(res, () => ctx.out.success(`Set ${categoryIds.length} categor(ies) on ${objectId}.`));
    });
}
