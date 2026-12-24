# SPDX-License-Identifier: AGPL-3.0-only
"""Read-only SQLite (.db/.sqlite) and Parquet preview bridge for KovynOffice."""
import json
import os
import sqlite3
import sys


def inspect_sqlite(path: str, max_rows: int) -> dict:
    uri = f"file:{path}?mode=ro"
    conn = sqlite3.connect(uri, uri=True, timeout=5)
    try:
        cur = conn.cursor()
        tables = [r[0] for r in cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        ).fetchall()]
        preview = {}
        for table in tables[:8]:
            safe = table.replace('"', '""')
            cur.execute(f'SELECT * FROM "{safe}" LIMIT ?', (max_rows,))
            cols = [d[0] for d in (cur.description or [])]
            rows = [list(r) for r in cur.fetchall()]
            count = cur.execute(f'SELECT COUNT(*) FROM "{safe}"').fetchone()[0]
            preview[table] = {"columns": cols, "rows": rows, "totalRows": count}
        return {"kind": "sqlite", "tables": tables, "preview": preview}
    finally:
        conn.close()


def inspect_parquet(path: str, max_rows: int) -> dict:
    try:
        import pyarrow.parquet as pq  # type: ignore
    except ImportError:
        return {
            "kind": "parquet",
            "error": "Parquet preview requires optional Python package 'pyarrow' (pip install pyarrow).",
            "tables": [],
            "preview": {},
        }
    pf = pq.ParquetFile(path)
    table = pf.read_row_group(0).slice(0, max_rows) if pf.num_row_groups > 0 else pf.read()
    cols = table.column_names
    rows = [[str(v) if v is not None else None for v in row] for row in zip(*[table[c].to_pylist() for c in cols])]
    return {
        "kind": "parquet",
        "tables": ["data"],
        "preview": {"data": {"columns": cols, "rows": rows[:max_rows], "totalRows": pf.metadata.num_rows}},
    }


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing file path"}))
        return 1
    path = os.path.abspath(sys.argv[1])
    max_rows = int(sys.argv[2]) if len(sys.argv) > 2 else 100
    if not os.path.isfile(path):
        print(json.dumps({"error": "File not found"}))
        return 1
    ext = os.path.splitext(path)[1].lower()
    if ext == ".parquet":
        print(json.dumps(inspect_parquet(path, max_rows)))
    else:
        print(json.dumps(inspect_sqlite(path, max_rows)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
