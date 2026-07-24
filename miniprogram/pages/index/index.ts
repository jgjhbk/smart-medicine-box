import { getAlertList, AlertItem } from "../../utils/alert-data";

type MedicineItem = {
  id: number;
  guardId: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
  dosageForm?: string;
  administrationRoute?: string;
};

type GuardianItem = {
  id: number;
  name: string;
  phone: string;
  relation: string;
};

Page({
  data: {
    time: "",
    date: "",
    timer: null as any,
    alertList: [] as AlertItem[],
    unReadAlertNum: 0,
    medicines: [] as MedicineItem[],
    hasGuardian: false,
    guardianList: [] as GuardianItem[],
    lastPromptSignature: "",
    pageStatus: 'loading' as 'loading' | 'noLogin' | 'noGuardian' | 'noMedicine' | 'normal'
  },

  onLoad() {
    this.updateTime();
    const timer = setInterval(() => {
      this.updateTime();
    }, 1000);
    this.setData({ timer });

    this.loadPageData();
  },

  onShow() {
    this.updateTime();
    this.loadPageData();
  },

  onUnload() {
    if (this.data.timer) {
      clearInterval(this.data.timer);
    }
  },

  loadPageData() {
    const app = getApp();
    // 提前刷新登录状态，同步最新全局数据
    app.refreshLoginState();
    const loginState = app.globalData.isLogin;

    const isValid = app.checkGuardianExist();
    if (!isValid) {
      if (!loginState) {
        this.setData({
          pageStatus: 'noLogin',
          medicines: [],
          hasGuardian: false,
          guardianList: []
        });
      } else {
        this.setData({
          pageStatus: 'noGuardian',
          medicines: [],
          hasGuardian: false,
          guardianList: []
        });
      }
      return;
    }

    const guardianList = app.getGuardianList();
    const hasGuardian = guardianList.length > 0;
    this.setData({ guardianList, hasGuardian });
    if (!hasGuardian) {
      this.setData({ medicines: [], pageStatus: "noGuardian" });
      return;
    }

    // 实时获取药品列表，修复之前读取旧data变量bug
    const medicines = app.getCurrentMedicineList();
    this.setData({
      medicines,
      pageStatus: medicines.length > 0 ? 'normal' : 'noMedicine'
    });

    this.loadAlertData();
  },

  loadAlertData() {
    const alerts = getAlertList();
    const unReadList = alerts.filter(item => !item.read);
    const unReadCount = unReadList.length;

    this.setData({
      alertList: alerts,
      unReadAlertNum: unReadCount
    });

    const signature = unReadList.map(item => item.id).sort().join(",");
    if (unReadCount > 0 && signature !== this.data.lastPromptSignature) {
      this.setData({ lastPromptSignature: signature });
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

  updateTime() {
    const now = new Date();
    const weekArr = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const week = now.getDay();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const dateStr = `${year}年${month}月${day} ${weekArr[week]}`;

    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${h}:${m}`;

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
  },

  goAddGuardian() {
    wx.navigateTo({
      url: "/pages/guard-manage/guard-manage"
    });
  },

  goAddMedicine() {
    const app = getApp();
    if (!app.checkGuardianExist()) return;

    const gid = app.getCurrentGuardId();
    if (!gid || gid === 0) {
      wx.showToast({ title: '请先在监护列表选中一位对象', icon: 'none' });
      return;
    }

    wx.navigateTo({
      url: "/pages/medicine-manage/medicine-manage"
    });
  },

  goAiAssistant() {
    const app = getApp();
    if (!app.globalData.isLogin) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    if (!app.checkGuardianExist()) return;
    wx.navigateTo({
      url: "/pages/ai-assistant/ai-assistant"
    });
  }
})
