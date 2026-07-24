import json
import logging
import os
import uuid

from dotenv import load_dotenv
from paho.mqtt import client as mqtt

from storage import process_device_event

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("miniapp-mqtt-bridge")


def on_connect(client, userdata, flags, reason_code, properties):
    if reason_code != 0:
        log.error("MQTT连接失败: %s", reason_code)
        return
    device_id = os.getenv("DEVICE_ID", "med-device-001")
    for topic in (
        f"med/{device_id}/ocr/up/text",
        f"med/{device_id}/data/up/health",
        f"med/{device_id}/event/up/#",
    ):
        client.subscribe(topic, qos=1)
        log.info("已订阅 %s", topic)


def on_message(client, userdata, message):
    try:
        body = json.loads(message.payload.decode("utf-8"))
        result = process_device_event(message.topic, body)
        log.info("事件处理完成 topic=%s result=%s", message.topic, result)
    except Exception:
        log.exception("设备事件处理失败 topic=%s", message.topic)


def main():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"miniapp-bridge-{uuid.uuid4().hex[:10]}")
    client.username_pw_set(os.environ["MQTT_USERNAME"], os.environ["MQTT_PASSWORD"])
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(os.getenv("MQTT_HOST", "127.0.0.1"), int(os.getenv("MQTT_PORT", "1883")), 60)
    client.loop_forever()


if __name__ == "__main__":
    main()
