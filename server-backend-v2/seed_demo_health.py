import json
from datetime import datetime, timezone, timedelta

from storage import db_conn, json_load


CHINA_TZ = timezone(timedelta(hours=8))
DEMO_ITEMS = [
    {"key": "blood", "label": "血压", "value": "120/80", "unit": "毫米汞柱", "icon": "🩺"},
    {"key": "weight", "label": "体重", "value": "65", "unit": "千克", "icon": "⚖️"},
    {"key": "heart", "label": "心率", "value": "85", "unit": "次/分钟", "icon": "❤️"},
    {"key": "sugar", "label": "血糖", "value": "5.6", "unit": "mmol/L", "icon": "🩸"},
    {"key": "oxygen", "label": "血氧饱和度", "value": "98", "unit": "%", "icon": "🫁"},
    {"key": "height", "label": "身高", "value": "170", "unit": "厘米", "icon": "📏"},
]


def main():
    today = datetime.now(tz=CHINA_TZ).strftime("%Y-%m-%d")
    conn = db_conn()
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
            for demo in DEMO_ITEMS:
                item = {"guardId": guard_id, "updateDate": today, **demo}
                index = next((i for i, saved in enumerate(health_list)
                              if int(saved.get("guardId") or 0) == guard_id
                              and saved.get("key") == demo["key"]
                              and saved.get("updateDate") == today), -1)
                if index >= 0:
                    health_list[index] = item
                else:
                    health_list.append(item)
            cursor.execute(
                "UPDATE miniapp_accounts SET user_storage=%s WHERE id=%s",
                (json.dumps(storage, ensure_ascii=False), account["id"]),
            )
        conn.commit()
    finally:
        conn.close()
    print(json.dumps({"accountId": account["id"], "guardId": guard_id, "date": today, "items": DEMO_ITEMS}, ensure_ascii=False))


if __name__ == "__main__":
    main()
