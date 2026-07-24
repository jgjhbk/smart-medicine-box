import json
import logging
import os
import re
import time
from datetime import datetime, timedelta, timezone

from app import send_subscription_message
from storage import db_conn, empty_storage, json_load


CHINA_TZ = timezone(timedelta(hours=8))
CHECK_INTERVAL_SECONDS = int(os.getenv("NOTICE_CHECK_INTERVAL", "30"))
REMINDER_WINDOW_MINUTES = int(os.getenv("MEDICINE_REMINDER_WINDOW", "5"))
MISS_REMINDER_DELAY_MINUTES = int(os.getenv("MISS_REMINDER_DELAY_MINUTES", "30"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
logger = logging.getLogger("medicine-notification-scheduler")


def ensure_dispatch_table():
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS notification_dispatch_log (
                    id BIGINT PRIMARY KEY AUTO_INCREMENT,
                    account_id BIGINT NOT NULL,
                    kind VARCHAR(32) NOT NULL,
                    dedupe_key VARCHAR(160) NOT NULL,
                    sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE KEY uk_notice_dispatch (account_id, kind, dedupe_key)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                """
            )
        conn.commit()
    finally:
        conn.close()


def list_accounts():
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id, openid, user_storage FROM miniapp_accounts")
            rows = cur.fetchall()
            for row in rows:
                row["user_storage"] = json_load(row.get("user_storage"), empty_storage())
            return rows
    finally:
        conn.close()


def has_dispatched(account_id, kind, dedupe_key):
    conn = db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id FROM notification_dispatch_log
                WHERE account_id=%s AND kind=%s AND dedupe_key=%s
                LIMIT 1
                """,
                (account_id, kind, dedupe_key),
            )
            return bool(cur.fetchone())
    finally:
        conn.close()


def mark_dispatched(account_id, kind, dedupe_key):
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


def is_scheduled_today(medicine, now):
    weekdays = [int(value) for value in medicine.get("weekDays") or []]
    return now.isoweekday() in weekdays


def is_finished_today(storage, medicine_id, now):
    date_keys = {
        f"{now.year}/{now.month}/{now.day}",
        now.strftime("%Y/%m/%d"),
        now.strftime("%Y-%m-%d"),
    }
    return any(
        int(record.get("medId") or 0) == int(medicine_id)
        and record.get("status") == "done"
        and str(record.get("date") or "") in date_keys
        for record in storage.get("takeRecordList") or []
    )


def medicine_notice_data(medicine, now):
    dose = str(medicine.get("dose") or "按计划服用")
    dosage_form = str(medicine.get("dosageForm") or "")
    if dosage_form and dosage_form not in dose:
        dose = f"{dose}{dosage_form}"
    scheduled_at = f"{now.strftime('%Y年%m月%d日')} {medicine['takeTime']}"
    return {
        "thing1": {"value": str(medicine.get("name") or "待服药品")[:20]},
        "time2": {"value": str(medicine["takeTime"])[:20]},
        "thing3": {"value": dose[:20]},
        "time15": {"value": scheduled_at[:20]},
    }


def miss_notice_data(medicine):
    dose = str(medicine.get("dose") or "1")
    dosage_form = str(medicine.get("dosageForm") or "")
    if dosage_form and dosage_form not in dose:
        dose = f"{dose}{dosage_form}"
    return {
        "thing1": {"value": str(medicine.get("name") or "待服药品")[:20]},
        "time2": {"value": str(medicine.get("takeTime") or "")[:20]},
        "phrase3": {"value": "未服药"},
        "thing4": {"value": f"已超时{MISS_REMINDER_DELAY_MINUTES}分钟"[:20]},
        "short_thing9": {"value": dose[:5]},
    }

def send_due_medicine_notifications():
    now = datetime.now(CHINA_TZ)
    now_minute = now.hour * 60 + now.minute
    for account in list_accounts():
        storage = account["user_storage"]
        if not (storage.get("notificationSettings") or {}).get("medicine"):
            continue
        current_guard_id = int(storage.get("currentGuardId") or 0)
        for medicine in storage.get("medicineList") or []:
            try:
                if int(medicine.get("guardId") or 0) != current_guard_id:
                    continue
                if not is_scheduled_today(medicine, now):
                    continue
                if is_finished_today(storage, medicine.get("id"), now):
                    continue
                hour, minute = [int(value) for value in str(medicine.get("takeTime") or "").split(":")]
                minutes_until = hour * 60 + minute - now_minute
                if minutes_until < 0 or minutes_until > REMINDER_WINDOW_MINUTES:
                    continue
                dedupe_key = f"{now.strftime('%Y-%m-%d')}:{medicine.get('id')}:{medicine.get('takeTime')}"
                if has_dispatched(account["id"], "medicine", dedupe_key):
                    continue
                send_subscription_message(
                    account["openid"],
                    "medicine",
                    medicine_notice_data(medicine, now),
                )
                mark_dispatched(account["id"], "medicine", dedupe_key)
                logger.info(
                    "medicine reminder sent account=%s medicine=%s takeTime=%s",
                    account["id"],
                    medicine.get("id"),
                    medicine.get("takeTime"),
                )
            except Exception as exc:
                logger.warning(
                    "medicine reminder failed account=%s medicine=%s: %s",
                    account.get("id"),
                    medicine.get("id"),
                    exc,
                )


def send_missed_notifications():
    now = datetime.now(CHINA_TZ)
    now_minute = now.hour * 60 + now.minute
    for account in list_accounts():
        storage = account["user_storage"]
        if not (storage.get("notificationSettings") or {}).get("miss"):
            continue
        current_guard_id = int(storage.get("currentGuardId") or 0)
        for medicine in storage.get("medicineList") or []:
            try:
                if int(medicine.get("guardId") or 0) != current_guard_id:
                    continue
                if not is_scheduled_today(medicine, now):
                    continue
                if is_finished_today(storage, medicine.get("id"), now):
                    continue
                hour, minute = [int(value) for value in str(medicine.get("takeTime") or "").split(":")]
                minutes_overdue = now_minute - (hour * 60 + minute)
                if minutes_overdue < MISS_REMINDER_DELAY_MINUTES:
                    continue
                dedupe_key = f"{now.strftime('%Y-%m-%d')}:{medicine.get('id')}:{medicine.get('takeTime')}"
                if has_dispatched(account["id"], "miss", dedupe_key):
                    continue
                send_subscription_message(
                    account["openid"],
                    "miss",
                    miss_notice_data(medicine),
                )
                mark_dispatched(account["id"], "miss", dedupe_key)
                logger.info(
                    "miss reminder sent account=%s medicine=%s takeTime=%s overdue=%smin",
                    account["id"],
                    medicine.get("id"),
                    medicine.get("takeTime"),
                    minutes_overdue,
                )
            except Exception as exc:
                logger.warning(
                    "miss reminder failed account=%s medicine=%s: %s",
                    account.get("id"),
                    medicine.get("id"),
                    exc,
                )

def expiry_notice_data(medicine, days):
    expiry_date = str(medicine.get("expiryDate") or "")
    warning = "药品已经过期，请停止使用" if days < 0 else "药品即将过期，请及时检查或更换"
    return {
        "thing1": {"value": str(medicine.get("name") or "待检查药品")[:20]},
        "time2": {"value": expiry_date[:20]},
        "thing3": {"value": warning[:20]},
        "number5": {"value": max(0, days)},
    }


def stock_notice_data(medicine, dose_count):
    stock = max(0, int(float(medicine.get("stock") or 0)))
    remaining_days = max(0, stock // max(1, dose_count))
    return {
        "thing1": {"value": str(medicine.get("name") or "待补充药品")[:20]},
        "short_thing2": {"value": f"{remaining_days}天"[:5]},
        "number3": {"value": stock},
    }


def send_expiry_and_stock_notifications():
    now = datetime.now(CHINA_TZ)
    today = now.date()
    for account in list_accounts():
        storage = account["user_storage"]
        settings = storage.get("notificationSettings") or {}
        current_guard_id = int(storage.get("currentGuardId") or 0)
        for medicine in storage.get("medicineList") or []:
            if int(medicine.get("guardId") or 0) != current_guard_id:
                continue

            expiry_date = str(medicine.get("expiryDate") or "")
            if settings.get("expiry") and settings.get("expiryGrantedAt") and expiry_date:
                try:
                    expiry = datetime.strptime(expiry_date, "%Y-%m-%d").date()
                    days = (expiry - today).days
                    if days <= 30:
                        dedupe_key = f"{medicine.get('id')}:{expiry_date}:{settings.get('expiryGrantedAt')}"
                        if not has_dispatched(account["id"], "expiry", dedupe_key):
                            send_subscription_message(account["openid"], "expiry", expiry_notice_data(medicine, days))
                            mark_dispatched(account["id"], "expiry", dedupe_key)
                            logger.info("expiry reminder sent account=%s medicine=%s days=%s", account["id"], medicine.get("id"), days)
                except Exception as exc:
                    logger.warning("expiry reminder failed account=%s medicine=%s: %s", account.get("id"), medicine.get("id"), exc)

            if settings.get("stock") and settings.get("stockGrantedAt") and medicine.get("stock") is not None:
                try:
                    match = re.search(r"\d+(?:\.\d+)?", str(medicine.get("dose") or "1"))
                    dose_count = max(1, int(float(match.group(0)))) if match else 1
                    stock = float(medicine.get("stock") or 0)
                    if stock <= dose_count * 3:
                        dedupe_key = f"{medicine.get('id')}:{settings.get('stockGrantedAt')}"
                        if not has_dispatched(account["id"], "stock", dedupe_key):
                            send_subscription_message(account["openid"], "stock", stock_notice_data(medicine, dose_count))
                            mark_dispatched(account["id"], "stock", dedupe_key)
                            logger.info("stock reminder sent account=%s medicine=%s stock=%s", account["id"], medicine.get("id"), stock)
                except Exception as exc:
                    logger.warning("stock reminder failed account=%s medicine=%s: %s", account.get("id"), medicine.get("id"), exc)

def run_forever():
    ensure_dispatch_table()
    logger.info(
        "scheduler started interval=%ss reminder_window=%smin",
        CHECK_INTERVAL_SECONDS,
        REMINDER_WINDOW_MINUTES,
    )
    while True:
        try:
            send_due_medicine_notifications()
            send_missed_notifications()
            send_expiry_and_stock_notifications()
        except Exception:
            logger.exception("notification scan failed")
        time.sleep(CHECK_INTERVAL_SECONDS)


if __name__ == "__main__":
    run_forever()
