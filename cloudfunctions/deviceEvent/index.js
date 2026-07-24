const cloud = require("wx-server-sdk");
const crypto = require("crypto");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const devices = db.collection("devices");
const events = db.collection("device_events");
const users = db.collection("user_data");

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseBody(event) {
  let body = event && event.body !== undefined ? event.body : event;
  if (typeof body === "string") body = JSON.parse(body || "{}");
  if (body && typeof body.payload === "string") {
    try {
      body = { ...body, ...JSON.parse(body.payload) };
    } catch (_) {}
  }
  return body || {};
}

function getHeader(event, name) {
  const headers = event && (event.headers || event.header) || {};
  const target = name.toLowerCase();
  const key = Object.keys(headers).find(item => item.toLowerCase() === target);
  return key ? headers[key] : "";
}

function verifyWebhook(event, body) {
  const expected = process.env.DEVICE_WEBHOOK_SECRET;
  if (!expected) throw new Error("云函数未配置 DEVICE_WEBHOOK_SECRET");
  const supplied = getHeader(event, "x-device-secret") || body.webhookSecret;
  if (!safeEqual(supplied, expected)) throw new Error("设备回调鉴权失败");
}

function chinaDateParts(value) {
  const date = new Date(value);
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = String(shifted.getUTCHours()).padStart(2, "0");
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  const second = String(shifted.getUTCSeconds()).padStart(2, "0");
  return {
    date: `${year}/${month}/${day}`,
    isoDate: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    time: `${hour}:${minute}`,
    fullTime: `${year}/${month}/${day} ${hour}:${minute}:${second}`
  };
}

function getEventTime(body) {
  const takenAt = body.data && body.data.takenAt;
  if (takenAt) {
    const source = String(takenAt).trim();
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(source);
    const parsed = new Date(source.replace(" ", "T") + (hasTimezone ? "" : "+08:00"));
    if (!Number.isNaN(parsed.getTime())) return parsed.getTime();
  }
  const timestamp = Number(body.timestamp);
  return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : Date.now();
}

function buildEventId(body) {
  if (body.eventId) return String(body.eventId);
  const source = [body.deviceId, body.msgType, body.timestamp, JSON.stringify(body.data || {})].join("|");
  return crypto.createHash("sha256").update(source).digest("hex");
}

function upsertHealthItem(list, guardId, key, label, value, unit, icon, updateDate) {
  if (value === undefined || value === null || value === "") return;
  const index = list.findIndex(item => item.guardId === guardId && item.key === key && item.updateDate === updateDate);
  const next = { guardId, key, label, value: String(value), unit, icon, updateDate };
  if (index >= 0) list[index] = next;
  else list.push(next);
}

function processHealth(storage, device, body, parts) {
  const data = body.data || {};
  const healthList = Array.isArray(storage.healthList) ? storage.healthList : [];
  upsertHealthItem(healthList, device.guardId, "blood", "血压", data.bloodPressure, "毫米汞柱", "🩸", parts.isoDate);
  upsertHealthItem(healthList, device.guardId, "heart", "心率", data.heartRate, "次/分钟", "❤️", parts.isoDate);
  upsertHealthItem(healthList, device.guardId, "sugar", "血糖", data.bloodSugar, "mmol/L", "🧪", parts.isoDate);
  storage.healthList = healthList;
}

function processPillTaken(storage, device, body, parts) {
  const data = body.data || {};
  const medicines = Array.isArray(storage.medicineList) ? storage.medicineList : [];
  const slots = Array.isArray(device.slots) ? device.slots : [];
  const slot = slots.find(item => Number(item.slotIndex) === Number(data.slotIndex));
  const medicine = medicines.find(item =>
    item.guardId === device.guardId && (
      slot && Number(item.id) === Number(slot.medicineId)
      || !slot && data.medicineName && item.name === data.medicineName
    )
  );
  if (!medicine) throw new Error("未找到设备仓位对应的药品");

  const records = Array.isArray(storage.takeRecordList) ? storage.takeRecordList : [];
  const existing = records.find(item => item.guardId === device.guardId && item.medId === medicine.id && item.date === parts.date);
  const wasDone = existing && existing.status === "done";
  if (existing) {
    existing.status = "done";
    existing.finishTime = parts.fullTime;
  } else {
    records.unshift({
      recordId: Number(`${Date.now()}${Math.abs(Number(data.slotIndex) || 0)}`),
      guardId: device.guardId,
      medId: medicine.id,
      date: parts.date,
      planTime: medicine.takeTime,
      finishTime: parts.fullTime,
      status: "done",
      name: medicine.name,
      dose: medicine.dose
    });
  }
  storage.takeRecordList = records;

  if (!wasDone) {
    const quantity = Number(data.quantity);
    const decrement = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    if (medicine.stock !== undefined) medicine.stock = Math.max(0, Number(medicine.stock) - decrement);
    const today = chinaDateParts(Date.now()).date;
    if (parts.date === today) medicine.finished = true;
  }
}

exports.main = async event => {
  const body = parseBody(event);
  verifyWebhook(event, body);
  if (!body.deviceId || !body.msgType) throw new Error("缺少 deviceId 或 msgType");

  const deviceResult = await devices.where({ deviceId: body.deviceId, enabled: true }).limit(1).get();
  const device = deviceResult.data[0];
  if (!device || !device.openid || !device.guardId) throw new Error("设备未绑定有效用户");

  const eventId = buildEventId(body);
  try {
    const oldEvent = await events.doc(eventId).get();
    if (oldEvent.data) return { code: 0, duplicate: true, eventId };
  } catch (_) {}

  const userResult = await users.where({ _openid: device.openid }).limit(1).get();
  const user = userResult.data[0];
  if (!user) throw new Error("未找到设备绑定的用户数据");

  const eventTime = getEventTime(body);
  const parts = chinaDateParts(eventTime);
  const storage = user.userStorage || {};
  if (body.msgType === "pill_taken") processPillTaken(storage, device, body, parts);
  if (body.msgType === "health_record_upload") processHealth(storage, device, body, parts);

  await users.doc(user._id).update({ data: { userStorage: storage, updatedAt: db.serverDate() } });
  await events.doc(eventId).set({
    data: {
      eventId,
      deviceId: body.deviceId,
      msgType: body.msgType,
      topic: body.topic || "",
      payload: body.data || {},
      eventTime,
      processed: true,
      createdAt: db.serverDate()
    }
  });
  return { code: 0, processed: true, eventId };
};
