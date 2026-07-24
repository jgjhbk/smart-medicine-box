import { getNotificationStatus, getNotificationTemplates } from "../../utils/api-client";

type NoticeKind = "medicine" | "miss" | "expiry" | "stock" | "fall";
type TemplateConfig = Partial<Record<NoticeKind, string>>;
type ItemStatus = "none" | "active" | "used";
type ReminderItem = {
  kind: NoticeKind;
  title: string;
  desc: string;
  rule: string;
  status: ItemStatus;
  statusText: string;
  buttonText: string;
};

const ITEM_DEFINITIONS: Array<Omit<ReminderItem, "status" | "statusText" | "buttonText">> = [
  { kind: "medicine", title: "到点服药提醒", desc: "提醒按计划服药", rule: "计划服药时间前5分钟发送" },
  { kind: "miss", title: "漏服通知", desc: "服药超时后通知监护人", rule: "超过计划时间30分钟仍未打卡时发送" },
  { kind: "expiry", title: "药品有效期提醒", desc: "提醒及时检查或更换药品", rule: "药品有效期剩余30天以内时发送一次" },
  { kind: "stock", title: "库存不足提醒", desc: "提醒及时补充药品", rule: "库存不超过约3次服药用量时发送一次" },
  { kind: "fall", title: "摔倒预警", desc: "穿戴设备发现疑似摔倒时通知", rule: "检测到疑似摔倒事件后立即发送" }
];

const GRANT_FIELDS: Record<NoticeKind, keyof NotificationSettings> = {
  medicine: "medicineGrantedAt",
  miss: "missGrantedAt",
  expiry: "expiryGrantedAt",
  stock: "stockGrantedAt",
  fall: "fallGrantedAt"
};

Page({
  data: {
    loading: true,
    subscribingKind: "" as NoticeKind | "",
    templates: {} as TemplateConfig,
    settings: {
      medicine: false,
      miss: false,
      expiry: false,
      stock: false,
      fall: false
    } as NotificationSettings,
    items: [] as ReminderItem[]
  },

  onLoad() {
    const app = getApp<IAppOption>();
    if (!app.checkGuardianExist()) return;
    const saved = app.globalData.userStorage.notificationSettings || this.data.settings;
    this.setData({ settings: { ...this.data.settings, ...saved } });
    this.loadPageData();
  },

  onShow() {
    if (!this.data.loading) this.loadStatuses();
  },

  async loadPageData() {
    try {
      const templates = await getNotificationTemplates();
      this.setData({ templates, loading: false });
      await this.loadStatuses();
    } catch (error) {
      console.error("订阅消息配置读取失败", error);
      this.setData({ loading: false });
      wx.showToast({ title: "提醒服务暂时不可用", icon: "none" });
    }
  },

  async loadStatuses() {
    let lastSentAt: Partial<Record<NoticeKind, number>> = {};
    try {
      const result = await getNotificationStatus();
      lastSentAt = result.lastSentAt || {};
    } catch (error) {
      console.warn("订阅使用状态读取失败", error);
    }

    const items = ITEM_DEFINITIONS.map(definition => {
      const grantValue = this.data.settings[GRANT_FIELDS[definition.kind]];
      const grantAt = grantValue ? new Date(String(grantValue)).getTime() : 0;
      const sentAt = Number(lastSentAt[definition.kind] || 0);
      const status: ItemStatus = !grantAt ? "none" : sentAt >= grantAt ? "used" : "active";
      return {
        ...definition,
        status,
        statusText: status === "none" ? "未订阅" : status === "active" ? "已订阅下一次" : "授权已使用",
        buttonText: status === "used" ? "续订下一次" : "订阅下一次"
      };
    });
    this.setData({ items });
  },

  async subscribeOne(e: WechatMiniprogram.TouchEvent) {
    const kind = e.currentTarget.dataset.kind as NoticeKind;
    if (this.data.subscribingKind) return;
    const templateId = this.data.templates[kind];
    if (!templateId) {
      wx.showModal({ title: "模板尚未配置", content: "该消息模板尚未配置，请联系管理员。", showCancel: false });
      return;
    }

    this.setData({ subscribingKind: kind });
    try {
      const result = await wx.requestSubscribeMessage({ tmplIds: [templateId] });
      const accepted = result[templateId] === "accept";
      if (!accepted) {
        wx.showToast({ title: "未获得本次提醒授权", icon: "none" });
        return;
      }
      const now = new Date().toISOString();
      const settings = { ...this.data.settings, [kind]: true, updatedAt: now } as NotificationSettings;
      (settings as any)[GRANT_FIELDS[kind]] = now;
      this.saveSettings(settings);
      await this.loadStatuses();
      wx.showToast({ title: "已订阅下一次提醒" });
    } catch (error) {
      console.error("订阅消息授权失败", error);
      wx.showToast({ title: "授权失败，请稍后重试", icon: "none" });
    } finally {
      this.setData({ subscribingKind: "" });
    }
  },

  saveSettings(settings: NotificationSettings) {
    const app = getApp<IAppOption>();
    app.globalData.userStorage.notificationSettings = settings;
    app.saveUserData();
    this.setData({ settings });
  }
});