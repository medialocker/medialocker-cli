import type { Command } from "commander";
import { contextFromCommand, splitList } from "./util.js";
import { renderTable } from "../ui/table.js";
import { formatBytes, formatCount, truncate, nullDash } from "../ui/format.js";

interface SearchItem {
  id: string;
  key: string;
  kind?: string;
  size?: number | string;
  bucket_name?: string;
}
interface SearchResult {
  items: SearchItem[];
  total: number;
  facets?: Record<string, unknown>;
}

export function registerSearch(program: Command): void {
  program
    .command("search [query]")
    .description("Full-text + facet search across media (GET /search)")
    .option("-b, --bucket <id>", "filter by bucket id")
    .option("-k, --kind <kind>", "image | video | audio | pdf | 3d | other")
    .option("--tag <tags>", "comma-separated tag names")
    .option("--category <categories>", "comma-separated category names")
    .option("--limit <n>", "page size", (v) => parseInt(v, 10))
    .option("--offset <n>", "page offset", (v) => parseInt(v, 10))
    .action(async (query: string | undefined, opts) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<SearchResult>("/search", {
        query: {
          q: query,
          bucketId: opts.bucket,
          kind: opts.kind,
          tags: splitList(opts.tag)?.join(","),
          categories: splitList(opts.category)?.join(","),
          limit: opts.limit,
          offset: opts.offset,
        },
      });
      ctx.out.data(res, () => {
        if (!res.items?.length) return ctx.out.note("No matches.");
        ctx.out.line(
          renderTable(
            ["Key", "Kind", "Size", "Bucket", "ID"],
            res.items.map((m) => [
              truncate(m.key, 40),
              m.kind ?? "—",
              formatBytes(m.size),
              nullDash(m.bucket_name),
              truncate(m.id, 36),
            ]),
          ),
        );
        ctx.out.note(`${res.items.length} of ${formatCount(res.total)} match(es)`);
      });
    });
}
