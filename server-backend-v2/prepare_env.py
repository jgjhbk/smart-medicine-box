import os
import secrets
import sys

BASE = "/home/ubuntu/物联网/code"
sys.path.insert(0, BASE)
from mqtt_config import DEVICE_ID, MQTT_BROKER, MQTT_PORT, MQTT_PWD, MQTT_USER
from mqtt_server_v3 import DB_CFG


def quote(value):
    return '"' + str(value).replace('\\', '\\\\').replace('"', '\\"') + '"'


values = {
    "DB_HOST": DB_CFG.get("host", "127.0.0.1"),
    "DB_PORT": DB_CFG.get("port", 3306),
    "DB_USER": DB_CFG.get("user", ""),
    "DB_PASSWORD": DB_CFG.get("password", ""),
    "DB_NAME": DB_CFG.get("database") or DB_CFG.get("db", ""),
    "MQTT_HOST": MQTT_BROKER,
    "MQTT_PORT": MQTT_PORT,
    "MQTT_USERNAME": MQTT_USER,
    "MQTT_PASSWORD": MQTT_PWD,
    "DEVICE_ID": DEVICE_ID,
    "WECHAT_APP_ID": "wx8a864ae446b3a230",
    "WECHAT_APP_SECRET": "",
    "API_JWT_SECRET": secrets.token_hex(32),
    "INTERNAL_EVENT_SECRET": secrets.token_hex(32),
    "PUBLIC_BASE_URL": "http://81.71.46.10:5001",
    "API_PORT": "5001",
    "API_HOST": "0.0.0.0",
    "NOTICE_TEMPLATE_MEDICINE": "7JBKzgBKb67LC4xA2vYFcK0M3ie71WLa6TwHESZDqiU",
    "NOTICE_TEMPLATE_MISS": "-Iri3HE5XpTVbPBUt-8GuMXQQ4-tSJRgepEEA2TTVIE",
    "NOTICE_TEMPLATE_EXPIRY": "1C9NIdzQv_qeyD9fniLUOjEV7EDeOB9VpU0F7VX1nLY",
    "NOTICE_TEMPLATE_STOCK": "ImZoFaaLXPjxdltb8M8YIna07ID1q46MO914MNm7Um8",
}

path = os.path.join(os.path.dirname(__file__), ".env")
old = {}
if os.path.exists(path):
    for line in open(path, encoding="utf-8"):
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.rstrip("\n").split("=", 1)
            old[key] = value
for key in ("WECHAT_APP_SECRET", "API_JWT_SECRET", "INTERNAL_EVENT_SECRET"):
    if old.get(key):
        values[key] = old[key].strip('"')
with open(path, "w", encoding="utf-8") as file:
    for key, value in values.items():
        file.write(f"{key}={quote(value)}\n")
os.chmod(path, 0o600)
print(".env已创建；请在服务器本地填写WECHAT_APP_SECRET，禁止发送到聊天或提交Git。")
