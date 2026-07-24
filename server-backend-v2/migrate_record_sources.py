import json
from datetime import datetime, timezone, timedelta

from storage import db_conn, json_load


CHINA_TZ = timezone(timedelta(hours=8))


def parse_finish_time(value):
    for fmt in ("%Y/%m/%d %H:%M:%S", "%Y-%m-%d %H:%M:%S"):
        try:
            return int(datetime.strptime(str(value), fmt).replace(tzinfo=CHINA_TZ).timestamp() * 1000)
        except (TypeError, ValueError):
            continue
    return 0


def main():
    conn = db_conn()
    updated_records = 0
    updated_accounts = 0
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id,user_storage FROM miniapp_accounts")
            accounts = cursor.fetchall()
            cursor.execute("SELECT account_id,device_id,slots_json FROM device_bindings WHERE enabled=1")
            bindings = cursor.fetchall()
            cursor.execute(
                "SELECT device_id,event_time,payload FROM device_event_log "
                "WHERE msg_type='pill_taken' AND processed=1 ORDER BY event_time"
            )
            events = cursor.fetchall()

            bindings_by_account = {}
            for binding in bindings:
                slots = json_load(binding["slots_json"], [])
                slot_map = {int(slot.get("slotIndex", 0)): int(slot.get("medicineId", 0)) for slot in slots}
                bindings_by_account.setdefault(int(binding["account_id"]), []).append({
                    "deviceId": binding["device_id"],
                    "slotMap": slot_map,
                })

            for account in accounts:
                storage = json_load(account["user_storage"], {})
                changed = False
                for record in storage.get("takeRecordList", []):
                    if record.get("source"):
                        continue
                    finish_ms = parse_finish_time(record.get("finishTime"))
                    if not finish_ms:
                        continue
                    med_id = int(record.get("medId") or 0)
                    for binding in bindings_by_account.get(int(account["id"]), []):
                        matched_slot = 0
                        for slot_index, slot_med_id in binding["slotMap"].items():
                            if slot_med_id == med_id:
                                matched_slot = slot_index
                                break
                        if not matched_slot:
                            continue
                        event = next((item for item in events
                                      if item["device_id"] == binding["deviceId"]
                                      and abs(int(item["event_time"]) - finish_ms) <= 120000
                                      and int(json_load(item["payload"], {}).get("slotIndex", 0)) == matched_slot), None)
                        if event:
                            record["source"] = "device"
                            record["deviceId"] = binding["deviceId"]
                            record["slotIndex"] = matched_slot
                            updated_records += 1
                            changed = True
                            break
                if changed:
                    cursor.execute(
                        "UPDATE miniapp_accounts SET user_storage=%s WHERE id=%s",
                        (json.dumps(storage, ensure_ascii=False), account["id"]),
                    )
                    updated_accounts += 1
        conn.commit()
    finally:
        conn.close()
    print(json.dumps({"updatedAccounts": updated_accounts, "updatedRecords": updated_records}))


if __name__ == "__main__":
    main()
