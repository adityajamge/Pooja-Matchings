import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export type Row = Record<string, unknown>;
type Sql = NeonQueryFunction<false, false>;

let ready: Promise<void> | undefined;

async function init(sql: Sql) {
  await sql.query(`create table if not exists suppliers (
    id serial primary key,
    name text unique not null
  )`);
  await sql.query(`create table if not exists bills (
    id uuid primary key default gen_random_uuid(),
    image_id text not null,
    supplier text,
    invoice_no text,
    amount numeric(12,2),
    bill_date date not null default current_date,
    status text not null default 'unpaid' check (status in ('paid','unpaid')),
    paid_on date,
    note text,
    created_at timestamptz not null default now()
  )`);
}

/** Runs one parameterised SQL statement on Neon (creating the tables the first time). */
export async function query(text: string, params: unknown[] = []): Promise<Row[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set in the environment");
  const sql: Sql = neon(url);
  ready ??= init(sql).catch((e) => {
    ready = undefined; // try again on the next request
    throw e;
  });
  await ready;
  return (await sql.query(text, params)) as Row[];
}
