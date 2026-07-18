const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const collection = db.collection("user_data");

exports.main = async event => {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) throw new Error("无法获取微信用户身份");

  const existing = await collection.where({ _openid: OPENID }).limit(1).get();
  const document = existing.data[0];

  if (event.action === "get") {
    return { found: Boolean(document), data: document || null };
  }

  if (event.action === "save") {
    const payload = {
      userStorage: event.userStorage || {},
      userInfo: event.userInfo || {},
      updatedAt: db.serverDate()
    };
    if (document) {
      await collection.doc(document._id).update({ data: payload });
      return { saved: true, created: false };
    }
    await collection.add({ data: { ...payload, _openid: OPENID, createdAt: db.serverDate() } });
    return { saved: true, created: true };
  }

  throw new Error("不支持的数据操作");
};
