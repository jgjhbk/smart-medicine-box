import json
import os
import sys
import time
import uuid

from paho.mqtt import client as mqtt

from storage import bind_device, db_conn, json_load


def load_target():
    conn = db_conn()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, openid, user_storage FROM miniapp_accounts "
                "ORDER BY updated_at DESC, id DESC LIMIT 1"
            )
            account = cursor.fetchone()
    finally:
        conn.close()
    if not account:
        raise RuntimeError("没有找到已登录的小程序账户")
    storage = json_load(account["user_storage"], {})
    guard_id = int(storage.get("currentGuardId") or 0)
    medicines = [item for item in storage.get("medicineList", []) if int(item.get("guardId") or 0) == guard_id]
    if not guard_id:
        raise RuntimeError("当前账户尚未选择监护对象")
    if not medicines:
        raise RuntimeError("当前监护对象尚未添加药品")
    return account, guard_id, medicines


def publish_taken(device_id, medicine, slot_index):
    timestamp = int(time.time() * 1000)
    payload = {
        "eventId": f"sim-{uuid.uuid4().hex}",
        "deviceId": device_id,
        "msgType": "pill_taken",
        "timestamp": timestamp,
        "data": {
            "medicineName": medicine.get("name", ""),
            "dosage": medicine.get("dose", ""),
            "slotIndex": slot_index,
            "takenAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        },
    }
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"miniapp-simulator-{uuid.uuid4().hex[:8]}")
    client.username_pw_set(os.environ["MQTT_USERNAME"], os.environ["MQTT_PASSWORD"])
    client.connect(os.getenv("MQTT_HOST", "127.0.0.1"), int(os.getenv("MQTT_PORT", "1883")), 10)
    client.loop_start()
    info = client.publish(
        f"med/{device_id}/event/up/pill_taken",
        json.dumps(payload, ensure_ascii=False),
        qos=1,
    )
    info.wait_for_publish(timeout=8)
    client.loop_stop()
    client.disconnect()
    return payload["eventId"]


def main():
    device_id = os.getenv("DEVICE_ID", "med-device-001")
    account, guard_id, medicines = load_target()
    slots = [
        {
            "slotIndex": index + 1,
            "medicineId": medicine.get("id"),
            "medicineName": medicine.get("name", ""),
        }
        for index, medicine in enumerate(medicines)
    ]
    if "--inspect" in sys.argv:
        print(json.dumps({
            "accountId": account["id"],
            "guardId": guard_id,
            "deviceId": device_id,
            "medicines": [
                {
                    "medicineId": medicine.get("id"),
                    "medicineName": medicine.get("name", ""),
                    "stock": medicine.get("stock"),
                    "slotIndex": index + 1,
                }
                for index, medicine in enumerate(medicines)
            ],
        }, ensure_ascii=False))
        return
    requested_slot = 2 if "--slot2" in sys.argv else 1
    if requested_slot > len(medicines):
        raise RuntimeError(f"药槽{requested_slot}尚未配置药品")
    medicine = medicines[requested_slot - 1]
    bind_device(account["id"], device_id, guard_id, slots)
    event_id = publish_taken(device_id, medicine, requested_slot)
    print(json.dumps({
        "accountId": account["id"],
        "guardId": guard_id,
        "deviceId": device_id,
        "slots": slots,
        "simulatedSlot": requested_slot,
        "eventId": event_id,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
