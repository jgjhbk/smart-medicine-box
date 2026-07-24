import json
from datetime import datetime, timedelta, timezone

from storage import db_conn, json_load


CHINA_TZ = timezone(timedelta(hours=8))
HEART_VALUES = [76, 78, 77, 79, 81, 80, 78, 77, 79, 82, 80, 81, 83, 79,
                78, 80, 82, 84, 81, 79, 80, 82, 83, 81, 84, 82, 83, 84]


def main():
    today = datetime.now(tz=CHINA_TZ).date()
    conn = db_conn()
    inserted = 0
    preserved = 0
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id,user_storage FROM miniapp_accounts ORDER BY updated_at DESC,id DESC LIMIT 1")
            account = cursor.fetchone()
            if not account:
                raise RuntimeError("没有找到小程序账户")
            storage = json_load(account["user_storage"], {})
            guard_id = int(storage.get("currentGuardId") or 0)
            if not guard_id:
                raise RuntimeError("当前账户没有选择监护对象")
            health_list = storage.setdefault("healthList", [])
            for days_ago in range(28, 0, -1):
                date = (today - timedelta(days=days_ago)).isoformat()
                exists = any(
                    int(item.get("guardId") or 0) == guard_id
                    and item.get("key") == "heart"
                    and item.get("updateDate") == date
                    for item in health_list
                )
                if exists:
                    preserved += 1
                    continue
                value = HEART_VALUES[28 - days_ago]
                health_list.append({
                    "guardId": guard_id,
                    "label": "心率",
                    "value": str(value),
                    "unit": "次/分钟",
                    "updateDate": date,
                    "icon": "❤️",
                    "key": "heart",
                })
                inserted += 1
            cursor.execute(
                "UPDATE miniapp_accounts SET user_storage=%s WHERE id=%s",
                (json.dumps(storage, ensure_ascii=False), account["id"]),
            )
        conn.commit()
    finally:
        conn.close()
    print(json.dumps({
        "accountId": account["id"],
        "guardId": guard_id,
        "range": f"{(today - timedelta(days=28)).isoformat()}..{(today - timedelta(days=1)).isoformat()}",
        "inserted": inserted,
        "preserved": preserved,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
