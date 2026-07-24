import hashlib
import json
import os
from datetime import datetime, timezone, timedelta

import pymysql
from dotenv import load_dotenv
from pymysql.cursors import DictCursor

load_dotenv()
CHINA_TZ = timezone(timedelta(hours=8))


def db_conn():
    return pymysql.connect(
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        database=os.environ["DB_NAME"],
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
    )


def empty_storage():
    return {
        "guardPatientList": [],
        "currentGuardId": 0,
        "medicineList": [],
        "takeRecordList": [],
        "takeCount": {"total": 0, "finish": 0},
        "healthList": [],
        "notificationSettings": {
            "medicine": False,
            "miss": False,
            "expiry": False,
            "stock": False,
            "fall": False,
        },
    }


def empty_user_info(openid):
    return {
        "avatarUrl": "",
        "nickName": "",
        "openid": openid,
        "authMode": "wechat",
        "gender": "保密",
        "birthday": "",
        "healthDesc": "",
    }


def json_load(value, fallback):
    if isinstance(value, (dict, list)):
        return value
    try:
        return json.loads(value or "")
    except (TypeError, ValueError):
        return fallback


def get_or_create_account(openid):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM miniapp_accounts WHERE openid=%s LIMIT 1", (openid,))
            row = cur.fetchone()
            if row:
                return row
            user_info = empty_user_info(openid)
            user_storage = empty_storage()
            cur.execute(
                "INSERT INTO miniapp_accounts(openid,user_info,user_storage) VALUES(%s,%s,%s)",
                (openid, json.dumps(user_info, ensure_ascii=False), json.dumps(user_storage, ensure_ascii=False)),
            )
            conn.commit()
            return {"id": cur.lastrowid, "openid": openid, "user_info": user_info, "user_storage": user_storage}
    finally:
        conn.close()


def get_account_data(account_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM miniapp_accounts WHERE id=%s LIMIT 1", (account_id,))
            row = cur.fetchone()
            if not row:
                return None
            row["user_info"] = json_load(row["user_info"], {})
            row["user_storage"] = json_load(row["user_storage"], empty_storage())
            return row
    finally:
        conn.close()


def save_account_data(account_id, user_info, user_storage):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE miniapp_accounts SET user_info=%s,user_storage=%s WHERE id=%s",
                (json.dumps(user_info, ensure_ascii=False), json.dumps(user_storage, ensure_ascii=False), account_id),
            )
        conn.commit()
    finally:
        conn.close()


def get_notification_dispatch_status(account_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT kind, MAX(UNIX_TIMESTAMP(sent_at) * 1000) AS last_sent_at
                FROM notification_dispatch_log
                WHERE account_id=%s AND kind IN ('medicine', 'miss', 'expiry', 'stock', 'fall')
                GROUP BY kind
                """,
                (account_id,),
            )
            return {
                row["kind"]: int(row["last_sent_at"] or 0)
                for row in cur.fetchall()
            }
    finally:
        conn.close()

def mark_notification_dispatch(account_id, kind, dedupe_key):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT IGNORE INTO notification_dispatch_log(account_id, kind, dedupe_key)
                VALUES(%s, %s, %s)
                """,
                (account_id, kind, dedupe_key),
            )
        conn.commit()
    finally:
        conn.close()

def bind_device(account_id, device_id, guard_id, slots):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT account_id FROM device_bindings WHERE device_id=%s LIMIT 1", (device_id,))
            existing = cur.fetchone()
            if existing and int(existing["account_id"]) != int(account_id):
                raise PermissionError("设备已绑定其他用户，请先由原用户解绑")
            cur.execute(
                """INSERT INTO device_bindings(device_id,account_id,guard_id,slots_json,enabled)
                   VALUES(%s,%s,%s,%s,1)
                   ON DUPLICATE KEY UPDATE account_id=VALUES(account_id),guard_id=VALUES(guard_id),
                   slots_json=VALUES(slots_json),enabled=1""",
                (device_id, account_id, guard_id, json.dumps(slots, ensure_ascii=False)),
            )
        conn.commit()
    finally:
        conn.close()


def unbind_device(account_id, device_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE device_bindings SET enabled=0 WHERE account_id=%s AND device_id=%s AND enabled=1",
                (account_id, device_id),
            )
            removed = cur.rowcount > 0
        conn.commit()
        return removed
    finally:
        conn.close()


def list_devices_for_account(account_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT device_id,guard_id,slots_json,enabled,created_at,updated_at "
                "FROM device_bindings WHERE account_id=%s AND enabled=1 ORDER BY updated_at DESC",
                (account_id,),
            )
            rows = cur.fetchall()
            for row in rows:
                row["slots"] = json_load(row.pop("slots_json"), [])
                row["deviceId"] = row.pop("device_id")
                row["guardId"] = int(row.pop("guard_id"))
                row["enabled"] = bool(row["enabled"])
                row["createdAt"] = row.pop("created_at").isoformat() if row.get("created_at") else ""
                row["updatedAt"] = row.pop("updated_at").isoformat() if row.get("updated_at") else ""
            return rows
    finally:
        conn.close()


def get_device_for_account(account_id, device_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM device_bindings WHERE account_id=%s AND device_id=%s AND enabled=1 LIMIT 1",
                (account_id, device_id),
            )
            return cur.fetchone()
    finally:
        conn.close()


def get_notice_target_for_device(device_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT b.guard_id,a.id AS account_id,a.openid,a.user_storage
                   FROM device_bindings b
                   JOIN miniapp_accounts a ON a.id=b.account_id
                   WHERE b.device_id=%s AND b.enabled=1 LIMIT 1""",
                (device_id,),
            )
            row = cur.fetchone()
            if not row:
                return None
            storage = json_load(row["user_storage"], empty_storage())
            guard_id = int(row["guard_id"])
            guardian = next((item for item in storage.get("guardPatientList", []) if int(item.get("id", 0)) == guard_id), {})
            return {
                "accountId": int(row["account_id"]),
                "openid": row["openid"],
                "guardId": guard_id,
                "guardName": guardian.get("name") or "监护对象",
                "notificationSettings": storage.get("notificationSettings", {}),
            }
    finally:
        conn.close()


def create_family_invitation(owner_account_id, device_id, token, expires_at):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM device_bindings WHERE account_id=%s AND device_id=%s AND enabled=1 LIMIT 1",
                (owner_account_id, device_id),
            )
            if not cur.fetchone():
                raise PermissionError("只有药箱主账号可以邀请家庭成员")
            cur.execute(
                "INSERT INTO family_invitations(token,owner_account_id,device_id,expires_at) VALUES(%s,%s,%s,%s)",
                (token, owner_account_id, device_id, expires_at),
            )
        conn.commit()
    finally:
        conn.close()


def get_family_invitation(token):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT i.*,a.user_info,b.guard_id
                   FROM family_invitations i
                   JOIN miniapp_accounts a ON a.id=i.owner_account_id
                   JOIN device_bindings b ON b.device_id=i.device_id AND b.account_id=i.owner_account_id
                   WHERE i.token=%s AND i.revoked=0 AND i.expires_at>NOW() LIMIT 1""",
                (token,),
            )
            row = cur.fetchone()
            if not row:
                return None
            user_info = json_load(row["user_info"], {})
            owner_data = get_account_data(row["owner_account_id"])
            storage = owner_data["user_storage"] if owner_data else {}
            guardian = next((x for x in storage.get("guardPatientList", []) if int(x.get("id", 0)) == int(row["guard_id"])), {})
            return {
                "ownerAccountId": int(row["owner_account_id"]),
                "deviceId": row["device_id"],
                "ownerName": user_info.get("nickName") or "家庭成员",
                "guardName": guardian.get("name") or "监护对象",
                "expiresAt": row["expires_at"].isoformat(),
            }
    finally:
        conn.close()


def accept_family_invitation(token, member_account_id):
    invite = get_family_invitation(token)
    if not invite:
        raise ValueError("邀请已失效，请让主账号重新邀请")
    if int(invite["ownerAccountId"]) == int(member_account_id):
        raise ValueError("主账号无需接受自己的邀请")
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO family_members(owner_account_id,member_account_id,device_id,role)
                   VALUES(%s,%s,%s,'viewer')
                   ON DUPLICATE KEY UPDATE owner_account_id=VALUES(owner_account_id),role='viewer'""",
                (invite["ownerAccountId"], member_account_id, invite["deviceId"]),
            )
        conn.commit()
        return invite
    finally:
        conn.close()


def list_family_members(owner_account_id, device_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT m.id,m.member_account_id,m.role,m.created_at,a.user_info
                   FROM family_members m JOIN miniapp_accounts a ON a.id=m.member_account_id
                   WHERE m.owner_account_id=%s AND m.device_id=%s ORDER BY m.created_at""",
                (owner_account_id, device_id),
            )
            rows = cur.fetchall()
            return [{
                "id": int(row["id"]),
                "name": json_load(row["user_info"], {}).get("nickName") or "家庭成员",
                "role": row["role"],
                "joinedAt": row["created_at"].isoformat(),
            } for row in rows]
    finally:
        conn.close()


def remove_family_member(owner_account_id, member_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM family_members WHERE id=%s AND owner_account_id=%s", (member_id, owner_account_id))
            removed = cur.rowcount > 0
        conn.commit()
        return removed
    finally:
        conn.close()


def list_shared_devices(member_account_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT m.device_id,m.owner_account_id,b.guard_id,a.user_info
                   FROM family_members m
                   JOIN device_bindings b ON b.device_id=m.device_id AND b.account_id=m.owner_account_id
                   JOIN miniapp_accounts a ON a.id=m.owner_account_id
                   WHERE m.member_account_id=%s AND b.enabled=1""",
                (member_account_id,),
            )
            result = []
            for row in cur.fetchall():
                owner = get_account_data(row["owner_account_id"])
                storage = owner["user_storage"] if owner else {}
                guardian = next((x for x in storage.get("guardPatientList", []) if int(x.get("id", 0)) == int(row["guard_id"])), {})
                result.append({
                    "deviceId": row["device_id"],
                    "ownerName": json_load(row["user_info"], {}).get("nickName") or "家庭成员",
                    "guardName": guardian.get("name") or "监护对象",
                })
            return result
    finally:
        conn.close()


def get_shared_device_data(member_account_id, device_id):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT m.owner_account_id,b.guard_id
                   FROM family_members m
                   JOIN device_bindings b ON b.device_id=m.device_id AND b.account_id=m.owner_account_id
                   WHERE m.member_account_id=%s AND m.device_id=%s AND b.enabled=1 LIMIT 1""",
                (member_account_id, device_id),
            )
            row = cur.fetchone()
            if not row:
                return None
            owner = get_account_data(row["owner_account_id"])
            if not owner:
                return None
            guard_id = int(row["guard_id"])
            storage = owner["user_storage"]
            return {
                "guardian": next((x for x in storage.get("guardPatientList", []) if int(x.get("id", 0)) == guard_id), {}),
                "medicines": [x for x in storage.get("medicineList", []) if int(x.get("guardId", 0)) == guard_id],
                "records": [x for x in storage.get("takeRecordList", []) if int(x.get("guardId", 0)) == guard_id],
                "health": [x for x in storage.get("healthList", []) if int(x.get("guardId", 0)) == guard_id],
            }
    finally:
        conn.close()


def get_notice_targets_for_device(device_id):
    primary = get_notice_target_for_device(device_id)
    targets = [primary] if primary else []
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT a.id AS account_id,a.openid,a.user_storage FROM family_members m
                   JOIN miniapp_accounts a ON a.id=m.member_account_id
                   WHERE m.device_id=%s""",
                (device_id,),
            )
            for row in cur.fetchall():
                storage = json_load(row["user_storage"], empty_storage())
                targets.append({
                    "accountId": int(row["account_id"]),
                    "openid": row["openid"],
                    "guardName": primary["guardName"] if primary else "监护对象",
                    "notificationSettings": storage.get("notificationSettings", {}),
                })
        return targets
    finally:
        conn.close()


def event_timestamp(message):
    data = message.get("data") or {}
    taken_at = data.get("takenAt")
    if taken_at:
        try:
            return int(datetime.strptime(taken_at, "%Y-%m-%d %H:%M:%S").replace(tzinfo=CHINA_TZ).timestamp() * 1000)
        except ValueError:
            pass
    try:
        value = int(message.get("timestamp") or 0)
        if value > 0:
            return value
    except (TypeError, ValueError):
        pass
    return int(datetime.now(tz=CHINA_TZ).timestamp() * 1000)


def stable_event_id(message):
    supplied = str(message.get("eventId") or "").strip()
    if supplied and len(supplied) <= 128:
        return supplied
    raw = "|".join([
        str(message.get("deviceId") or ""),
        str(message.get("msgType") or ""),
        str(message.get("timestamp") or ""),
        json.dumps(message.get("data") or {}, ensure_ascii=False, sort_keys=True),
    ])
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def upsert_health(storage, guard_id, key, label, value, unit, icon, date):
    if value in (None, ""):
        return
    items = storage.setdefault("healthList", [])
    target = next((x for x in items if x.get("guardId") == guard_id and x.get("key") == key and x.get("updateDate") == date), None)
    row = {"guardId": guard_id, "key": key, "label": label, "value": str(value), "unit": unit, "icon": icon, "updateDate": date}
    if target:
        target.update(row)
    else:
        items.append(row)


def apply_health(storage, guard_id, message, dt):
    data = message.get("data") or {}
    date = dt.strftime("%Y-%m-%d")
    upsert_health(storage, guard_id, "blood", "血压", data.get("bloodPressure"), "毫米汞柱", "🩸", date)
    upsert_health(storage, guard_id, "heart", "心率", data.get("heartRate"), "次/分钟", "❤️", date)
    upsert_health(storage, guard_id, "sugar", "血糖", data.get("bloodSugar"), "mmol/L", "🧪", date)


def apply_pill_taken(storage, binding, message, dt):
    data = message.get("data") or {}
    guard_id = int(binding["guard_id"])
    slots = json_load(binding.get("slots_json"), [])
    slot = next((x for x in slots if int(x.get("slotIndex", -1)) == int(data.get("slotIndex", -2))), None)
    medicines = storage.setdefault("medicineList", [])
    medicine = None
    if slot:
        medicine = next((x for x in medicines if int(x.get("id", -1)) == int(slot.get("medicineId", -2)) and int(x.get("guardId", 0)) == guard_id), None)
    if not medicine and data.get("medicineName"):
        medicine = next((x for x in medicines if x.get("name") == data["medicineName"] and int(x.get("guardId", 0)) == guard_id), None)
    if not medicine:
        raise ValueError("未找到仓位对应药品")

    date = f"{dt.year}/{dt.month}/{dt.day}"
    records = storage.setdefault("takeRecordList", [])
    existing = next((x for x in records if x.get("date") == date and x.get("medId") == medicine.get("id") and x.get("guardId") == guard_id), None)
    already_done = bool(existing and existing.get("status") == "done")
    finish_time = dt.strftime("%Y/%m/%d %H:%M:%S")
    if existing:
        existing.update({"status": "done", "finishTime": finish_time})
    else:
        records.insert(0, {
            "recordId": int(dt.timestamp() * 1000),
            "guardId": guard_id,
            "medId": medicine["id"],
            "date": date,
            "planTime": medicine.get("takeTime", dt.strftime("%H:%M")),
            "finishTime": finish_time,
            "status": "done",
            "name": medicine.get("name", "药品"),
            "dose": medicine.get("dose", data.get("dosage", "")),
            "source": "device",
            "deviceId": binding.get("device_id", ""),
            "slotIndex": data.get("slotIndex"),
        })
    if not already_done:
        quantity = data.get("quantity", 1)
        try:
            quantity = float(quantity)
        except (TypeError, ValueError):
            quantity = 1
        if medicine.get("stock") is not None:
            medicine["stock"] = max(0, float(medicine["stock"]) - max(quantity, 0))
        if dt.date() == datetime.now(tz=CHINA_TZ).date():
            medicine["finished"] = True
        counts = storage.setdefault("takeCount", {"total": 0, "finish": 0})
        counts["total"] = int(counts.get("total", 0)) + 1
        counts["finish"] = int(counts.get("finish", 0)) + 1


def process_device_event(topic, message):
    device_id = str(message.get("deviceId") or "").strip()
    msg_type = str(message.get("msgType") or "").strip()
    if not device_id or not msg_type:
        raise ValueError("缺少deviceId或msgType")
    eid = stable_event_id(message)
    ts = event_timestamp(message)
    dt = datetime.fromtimestamp(ts / 1000, tz=CHINA_TZ)

    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM device_bindings WHERE device_id=%s AND enabled=1 LIMIT 1", (device_id,))
            binding = cur.fetchone()
            if not binding:
                raise ValueError("设备尚未绑定小程序用户")
            cur.execute(
                """INSERT IGNORE INTO device_event_log(event_id,device_id,msg_type,topic,payload,event_time)
                   VALUES(%s,%s,%s,%s,%s,%s)""",
                (eid, device_id, msg_type, topic or "", json.dumps(message.get("data") or {}, ensure_ascii=False), ts),
            )
            if cur.rowcount == 0:
                conn.rollback()
                return {"duplicate": True, "eventId": eid}
            cur.execute("SELECT user_storage FROM miniapp_accounts WHERE id=%s FOR UPDATE", (binding["account_id"],))
            account = cur.fetchone()
            if not account:
                raise ValueError("设备绑定用户不存在")
            storage = json_load(account["user_storage"], empty_storage())
            if msg_type == "pill_taken":
                apply_pill_taken(storage, binding, message, dt)
            elif msg_type == "health_record_upload":
                apply_health(storage, int(binding["guard_id"]), message, dt)
            cur.execute(
                "UPDATE miniapp_accounts SET user_storage=%s WHERE id=%s",
                (json.dumps(storage, ensure_ascii=False), binding["account_id"]),
            )
            cur.execute(
                "UPDATE device_event_log SET processed=1,processed_at=NOW() WHERE event_id=%s",
                (eid,),
            )
        conn.commit()
        return {"processed": True, "eventId": eid}
    except Exception as exc:
        conn.rollback()
        raise exc
    finally:
        conn.close()
