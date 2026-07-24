const cloud = require("wx-server-sdk");
const templates = require("./config");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

function getPublicConfig() {
  return Object.keys(templates).reduce((result, key) => {
    result[key] = templates[key].id || "";
    return result;
  }, {});
}

async function sendToCurrentUser(openid, kind) {
  const template = templates[kind];
  if (!template || !template.id) {
    throw new Error(`订阅消息模板未配置: ${kind || "unknown"}`);
  }

  return cloud.openapi.subscribeMessage.send({
    touser: openid,
    templateId: template.id,
    page: template.page,
    miniprogramState: "developer",
    lang: "zh_CN",
    data: template.data
  });
}

exports.main = async event => {
  const { OPENID } = cloud.getWXContext();
  const action = event && event.action;

  if (action === "getConfig") {
    return { templates: getPublicConfig() };
  }

  if (action === "sendTest") {
    if (!OPENID) throw new Error("无法识别当前微信用户");
    const result = await sendToCurrentUser(OPENID, event.kind);
    return { sent: true, result };
  }

  throw new Error(`不支持的操作: ${action || "empty"}`);
};
