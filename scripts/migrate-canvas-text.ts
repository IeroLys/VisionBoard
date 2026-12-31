import { eq } from "drizzle-orm";
import { db } from "../db";
import { canvas } from "../db/schema";

function htmlToPlain(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

async function main() {
  const rows = await db.select().from(canvas);
  let changed = 0;
  for (const row of rows) {
    const data = row.data;
    if (!data?.objects?.length) continue;
    let touched = false;
    const objects = data.objects.map((o) => {
      if (o.type === "text" && typeof o.text === "string" && /<[^>]+>/.test(o.text)) {
        touched = true;
        return { ...o, text: htmlToPlain(o.text) };
      }
      return o;
    });
    if (touched) {
      await db.update(canvas).set({ data: { ...data, objects } }).where(eq(canvas.id, row.id));
      changed++;
    }
  }
  console.log(`Мигрировано холстов: ${changed}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });