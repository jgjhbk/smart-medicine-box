from pathlib import Path

from storage import db_conn


def main():
    schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
    statements = [item.strip() for item in schema.split(";") if item.strip()]
    conn = db_conn()
    try:
        with conn.cursor() as cursor:
            for statement in statements:
                cursor.execute(statement)
        conn.commit()
    finally:
        conn.close()
    print(f"database migration complete: {len(statements)} statements")


if __name__ == "__main__":
    main()
