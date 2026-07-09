import { getAlertList, AlertItem } from "../../utils/alert-data";
type MedicineItem = {
  id: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
};

Page({
  data: {
    time: "",
    date: "",
    timer: null as any,
    alertList: [] as AlertItem[],
    unReadAlertNum: 0,
    medicines: [] as MedicineItem[]
  },

  onLoad() {
    this.updateTime();
    this.setData({
      timer: setInterval(() => {
        this.updateTime();
      }, 1000)
    });
    this.loadMedicineData();
    // 加载告警
    const alerts = getAlertList();
    const unReadList = alerts.filter(item => !item.read);
    const unReadCount = unReadList.length;
    this.setData({
      alertList: alerts,
      unReadAlertNum: unReadCount
    });
    if (unReadCount > 0) {
      wx.showModal({
        title: "用药预警提醒",
        content: `您当前有${unReadCount}条未处理用药预警，请前往【我的】页面查看完整详情并处理。`,
        cancelText: "稍后查看",
        confirmText: "前往我的",
        success(res) {
          if (res.confirm) {
            wx.switchTab({ url: "/pages/mine/mine" });
          }
        }
      });
    }
  },

  // 切回tab页面，重新拉取药品（管理页修改后自动刷新）
  onShow() {
    this.loadMedicineData();
  },

  onUnload() {
    clearInterval(this.data.timer);
  },

  // 从缓存加载药品，无缓存则初始化默认数据
  loadMedicineData() {
    let list = wx.getStorageSync("medicineList") || [];
    // 缓存为空，写入默认模板
    if (!list || list.length === 0) {
      list = [
        { id: 6, name: "奥美拉唑胃药", takeTime: "07:30", dose: "1粒", cycle: "每日早饭前半小时", period: "morning", finished: false },
        { id: 1, name: "硝苯地平降压片", takeTime: "08:00", dose: "1片", cycle: "每日早饭后", period: "morning", finished: false },
        { id: 4, name: "二甲双胍缓释片", takeTime: "08:00", dose: "1片", cycle: "每日早餐后", period: "morning", finished: false },
        { id: 8, name: "硫酸氨基葡萄糖胶囊", takeTime: "12:00", dose: "2粒", cycle: "每日午饭后", period: "noon", finished: false },
        { id: 2, name: "复合维生素B", takeTime: "12:30", dose: "1粒", cycle: "每日午餐后", period: "noon", finished: false },
        { id: 7, name: "甲钴胺营养神经片", takeTime: "18:00", dose: "1片", cycle: "每日晚餐后", period: "night", finished: false },
        { id: 3, name: "碳酸钙D3钙片", takeTime: "20:00", dose: "2片", cycle: "每日睡前", period: "night", finished: false },
        { id: 5, name: "阿托伐他汀降脂药", takeTime: "21:00", dose: "1粒", cycle: "每晚睡前服用", period: "night", finished: false }
      ];
      wx.setStorageSync("medicineList", list);
    }
    this.setData({ medicines: list });
  },

  updateTime() {
    const now = new Date();
    const weekArr = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const week = weekArr[now.getDay()];
    const dateStr = `${year}年${month}月${day} ${week}`;

    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${hour}:${minute}`;

    this.setData({
      date: dateStr,
      time: timeStr
    });
  },

  showAllAlert() {
    const unReadList = this.data.alertList.filter(i => !i.read);
    wx.showModal({
      title: "用药预警提醒",
      content: `您当前有${unReadList.length}条未处理用药预警，请前往【我的】页面查看完整详情并处理。`,
      confirmText: "前往我的",
      success(res) {
        if (res.confirm) {
          wx.switchTab({ url: "/pages/mine/mine" });
        }
      }
    });
  }
})