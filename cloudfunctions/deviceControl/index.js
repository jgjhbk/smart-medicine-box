const cloud = require("wx-server-sdk");
const mqtt = require("mqtt");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

function publish(url, options, topic, message) {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(url, { ...options, connectTimeout: 5000, reconnectPeriod: 0 });
    const timer = setTimeout(() => {
      client.end(true);
      reject(new Error("MQTT连接超时"));
    }, 7000);
    client.once("error", error => {
      clearTimeout(timer);
      client.end(true);
      reject(error);
    });
    client.once("connect", () => {
      client.publish(topic, JSON.stringify(message), { qos: 1 }, error => {
        clearTimeout(timer);
        client.end();
        if (error) reject(error);
        else resolve();
      });
    });
  });
}

exports.main = async event => {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) throw new Error("无法识别当前微信用户");
  const deviceId = String(event.deviceId || "");
  const deviceResult = await db.collection("devices").where({ deviceId, openid: OPENID, enabled: true }).limit(1).get();
  if (!deviceResult.data[0]) throw new Error("无权控制该设备");

  const url = process.env.MQTT_URL;
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;
  if (!url || !username || !password) throw new Error("云函数未配置MQTT连接环境变量");

  const type = event.type === "control" ? "control" : "tts";
  const topic = type === "control"
    ? `med/${deviceId}/cmd/down/control`
    : `med/${deviceId}/voice/down/tts`;
  const data = type === "control"
    ? { command: String(event.command || "") }
    : { voiceText: String(event.voiceText || "").slice(0, 100) };
  if (type === "tts" && !data.voiceText) throw new Error("播报内容不能为空");
  if (type === "control" && !data.command) throw new Error("控制命令不能为空");

  const message = { deviceId, msgType: type === "tts" ? "tts_play" : "device_control", timestamp: Date.now(), data };
  await publish(url, { clientId: `wx-cloud-${Date.now()}`, username, password }, topic, message);
  return { sent: true, topic };
};
