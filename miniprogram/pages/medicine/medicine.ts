import { removeMedAlert, syncDailyMedicineRecords } from "../../utils/alert-data";

type RecordItem = {
  guardId: number;
  name: string;
  time: string;
  source: "manual" | "device";
};

type MedicineItem = {
  id: number;
  guardId: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
  expiryDate?: string;
  stock?: number;
  autoManaged?: boolean;
};

Page({
  data: {
    time: "",
    date: "",
    timer: null as any,
    medicineList: [] as MedicineItem[],
    recordList: [] as RecordItem[],
    renderList: [] as MedicineItem[],
    hasGuardian: false,
    pageStatus: 'loading' as 'loading' | 'noLogin' | 'noGuardian' | 'noMedicine' | 'normal'
  },

  onLoad() {
    this.updateTime();
    const timer = setInterval(() => {
      this.updateTime();
    }, 1000);
    this.setData({ timer });
    this.refreshData();
  },

  onShow() {
    this.updateTime();
    this.refreshData();
  },

  async refreshData() {
    const app = getApp<IAppOption>();
    try {
      await app.loadUserDataFromCloud();
    } catch (error) {
      console.warn("刷新云端用药数据失败，继续使用本地缓存", error);
    }
    this.loadData();
  },


  onUnload() {
    if (this.data.timer) {
      clearInterval(this.data.timer);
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

    this.setData({ date: dateStr, time: timeStr });
  },

  loadData() {
    const app = getApp<IAppOption>();
    app.refreshLoginState();
    if (app.globalData.isLogin) syncDailyMedicineRecords();
    const loginState = app.globalData.isLogin;

    const isValid = app.checkGuardianExist();
    if (!isValid) {
      if (!loginState) {
        this.setData({
          pageStatus: 'noLogin',
          medicineList: [],
          renderList: [],
          recordList: [],
          hasGuardian: false
        });
      } else {
        this.setData({
          pageStatus: 'noGuardian',
          medicineList: [],
          renderList: [],
          recordList: [],
          hasGuardian: false
        });
      }
      return;
    }

    const guardList = app.getGuardianList();
    const hasGuardian = guardList.length > 0;
    this.setData({ hasGuardian });
    if (!hasGuardian) {
      this.setData({ pageStatus: "noGuardian", medicineList: [], renderList: [], recordList: [] });
      return;
    }

    const filterMedicines = app.getCurrentMedicineList();
    // 简易当日展示记录
    const records = app.globalData.userStorage.takeRecordList || [];
    const today = new Date();
    const todayDateStr = `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`;
    const todayRecords = records.filter(item => item.date === todayDateStr);
    const simpleRecord: RecordItem[] = todayRecords.map(r => ({
      guardId: r.guardId,
      name: r.name,
      time: r.finishTime || "",
      source: r.source === "device" ? "device" : "manual"
    }));

    this.setData({
      medicineList: filterMedicines,
      recordList: simpleRecord,
      pageStatus: filterMedicines.length > 0 ? 'normal' : 'noMedicine'
    }, () => {
      this.sortList();
    });
  },

  sortList() {
    const arr = this.data.medicineList.slice();
    arr.sort((a, b) => Number(a.finished) - Number(b.finished));
    this.setData({ renderList: arr });
  },

  takeMedicine(e: any) {
    const app = getApp<IAppOption>();
    if (!app.checkGuardianExist()) return;

    const targetId = Number(e.currentTarget.dataset.id);
    const storage = app.globalData.userStorage;
    const targetItem = storage.medicineList.find(item => item.id === targetId);

    if (!targetItem || targetItem.finished) {
      wx.showToast({ title: '已打卡', icon: 'none' });
      return;
    }

    const doseMatch = targetItem.dose.match(/\d+(?:\.\d+)?/);
    const doseCount = doseMatch ? Number(doseMatch[0]) : 1;
    if (targetItem.stock !== undefined && targetItem.stock < doseCount) {
      wx.showToast({ title: "库存不足，请先补充药品", icon: "none" });
      return;
    }

    // 1. 标记今日临时打卡状态
    storage.medicineList = storage.medicineList.map(item => {
      if (item.id === targetId) {
        const nextStock = item.stock === undefined ? undefined : Math.max(0, item.stock - doseCount);
        return { ...item, finished: true, stock: nextStock };
      }
      return item;
    });

    // 2. 写入完整历史记录（用于日历统计）
    const now = new Date();
    const todayDate = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
    const fullTime = now.toLocaleString();
    const existTodayRecord = storage.takeRecordList.find(
      r => r.date === todayDate && r.medId === targetItem.id
    );
    if (!existTodayRecord) {
      const newHistoryItem = {
        recordId: Date.now(),
        guardId: targetItem.guardId,
        medId: targetItem.id,
        date: todayDate,
        planTime: targetItem.takeTime,
        finishTime: fullTime,
        status: "done" as const,
        name: targetItem.name,
        dose: targetItem.dose,
        source: "manual" as const
      };
      storage.takeRecordList.unshift(newHistoryItem);
    }

    // 原有计数统计
    storage.takeCount.total += 1;
    storage.takeCount.finish += 1;

    app.globalData.userStorage = storage;
    app.saveUserData();
    removeMedAlert(targetItem.id);
    this.loadData();
    wx.showToast({ title: '打卡成功', icon: 'success' });
  },

  goMine() {
    wx.switchTab({ url: "/pages/mine/mine" });
  },

  goAddMedicine() {
    const app = getApp();
    if (!app.checkGuardianExist()) return;

    const gid = app.getCurrentGuardId();
    if (!gid) {
      wx.showToast({ title: '请先选择监护对象', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: "/pages/medicine-manage/medicine-manage" });
  },

  goAddGuardian() {
    wx.navigateTo({ url: "/pages/guard-manage/guard-manage" });
  }
})
