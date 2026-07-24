import { isNeedTakeToday } from "./utils/medicine-filter";
import { syncDailyMedicineRecords } from "./utils/alert-data";
import { getServerUserData, saveServerUserData, serverWechatLogin } from "./utils/api-client";

function createEmptyUserStorage() {
  return {
    guardPatientList: [] as GuardPatientData[],
    currentGuardId: 0,
    medicineList: [] as MedicineData[],
    takeRecordList: [] as TakeRecordData[],
    takeCount: { total: 0, finish: 0 },
    healthList: [] as any[],
    notificationSettings: {
      medicine: false,
      miss: false,
      expiry: false,
      stock: false,
      fall: false
    }
  };
}

App({
  globalData: {
    userInfo: {
      avatarUrl: "",
      nickName: "",
      openid: "",
      authMode: "",
      gender: "保密",
      birthday: "",
      healthDesc: ""
    },
    isLoginedFlag: false,
    isLogin: false,
    userStorage: {
      guardPatientList: [] as Array<{
        id: number;
        name: string;
        phone: string;
        relation: string;
      }>,
      currentGuardId: 0,
      medicineList: [] as Array<{
        id: number;
        guardId: number;
        name: string;
        takeTime: string;
        dose: string;
        dosageForm?: "片" | "胶囊" | "糖浆" | "散";
        administrationRoute?: "口服" | "含服" | "吸入" | "外用" | "滴眼" | "滴耳" | "静脉注射";
        cycle: string;
        weekDays: number[]; // 服药星期数组 [2,4]周二周四
        period: "morning" | "noon" | "night";
        finished: boolean;
        expiryDate?: string;
        stock?: number;
      }>,
      // 升级完整服药历史记录，支撑日历/时间轴统计
      takeRecordList: [] as Array<{
        recordId: number;
        guardId: number;
        medId: number;
        date: string; // "2026/07/13"
        planTime: string;
        finishTime?: string;
        status: "done" | "miss";
        name: string;
        dose: string;
      }>,
      takeCount: { total: 0, finish: 0 },
      healthList: [] as any[],
      notificationSettings: {
        medicine: false,
        miss: false,
        expiry: false,
        stock: false,
        fall: false
      }
    }
  },
  cloudSaveTimer: null as any,
  medicineReminderTimer: null as any,
  medicineReminderModalVisible: false,

  onLaunch() {
    wx.cloud.init({
      traceUser: true
    });
    this.refreshLoginState();
    if (this.globalData.isLogin) {
      syncDailyMedicineRecords(this);
      this.loadUserDataFromCloud().catch(error => console.error("云端数据刷新失败", error));
    }
  },

  onShow() {
    this.startForegroundMedicineReminder();
    if (this.globalData.isLogin) {
      this.loadUserDataFromCloud()
        .then(() => this.checkForegroundMedicineReminder())
        .catch(error => console.error("设备数据云端刷新失败", error));
    }
  },

  onHide() {
    this.stopForegroundMedicineReminder();
  },

  startForegroundMedicineReminder() {
    this.stopForegroundMedicineReminder();
    this.checkForegroundMedicineReminder();
    this.medicineReminderTimer = setInterval(() => {
      this.checkForegroundMedicineReminder();
    }, 10000);
  },

  stopForegroundMedicineReminder() {
    if (!this.medicineReminderTimer) return;
    clearInterval(this.medicineReminderTimer);
    this.medicineReminderTimer = null;
  },

  checkForegroundMedicineReminder() {
    if (this.medicineReminderModalVisible) return;
    if (!this.globalData.isLogin || !this.getCurrentGuardId()) return;

    const now = new Date();
    const nowMinute = now.getHours() * 60 + now.getMinutes();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const candidates = this.getCurrentMedicineList().filter(item => {
      const [hour, minute] = String(item.takeTime || "").split(":").map(Number);
      const takeMinute = hour * 60 + minute;
      const minutesUntil = takeMinute - nowMinute;
      if (item.finished || !Number.isFinite(takeMinute) || minutesUntil < 0 || minutesUntil > 5) return false;
      const reminderKey = `foregroundMedicineReminder_${dateKey}_${item.guardId}_${item.id}_${item.takeTime}`;
      return wx.getStorageSync(reminderKey) !== true;
    });
    if (!candidates.length) return;

    const firstTakeTime = candidates.map(item => item.takeTime).sort()[0];
    const dueMedicines = candidates.filter(item => item.takeTime === firstTakeTime);
    const pages = getCurrentPages();
    const currentPage = pages[pages.length - 1] as any;
    const reminder = currentPage && currentPage.selectComponent
      ? currentPage.selectComponent("#medicineReminder")
      : null;
    if (!reminder || typeof reminder.showReminder !== "function") {
      setTimeout(() => this.checkForegroundMedicineReminder(), 300);
      return;
    }

    dueMedicines.forEach(item => {
      const reminderKey = `foregroundMedicineReminder_${dateKey}_${item.guardId}_${item.id}_${item.takeTime}`;
      wx.setStorageSync(reminderKey, true);
    });
    this.medicineReminderModalVisible = true;
    wx.vibrateLong({ fail: error => console.warn("服药提醒震动失败", error) });

    const [takeHour, takeMinute] = String(firstTakeTime).split(":").map(Number);
    const minutesUntil = Math.max(0, takeHour * 60 + takeMinute - nowMinute);
    reminder.showReminder({ medicines: dueMedicines, takeTime: firstTakeTime, minutesUntil });
  },
  refreshLoginState() {
    try {
      const storageUser = wx.getStorageSync("userInfo");
      const loginFlag = wx.getStorageSync("isLoginedFlag");
      const wechatLoginFlag = wx.getStorageSync("wechatLoginFlag");
      const isWechatSession = wechatLoginFlag === true || storageUser && storageUser.authMode === "wechat";
      if (storageUser && storageUser.openid && loginFlag === true && isWechatSession) {
        this.globalData.userInfo = {
          ...this.globalData.userInfo,
          ...storageUser,
          authMode: "wechat"
        };
        wx.setStorageSync("userInfo", this.globalData.userInfo);
        wx.setStorageSync("wechatLoginFlag", true);
        this.globalData.isLoginedFlag = true;
        this.globalData.isLogin = true;
        const key = `userData_${storageUser.openid}`;
        const userData = wx.getStorageSync(key);
        if (userData) {
          this.globalData.userStorage = {
            ...this.globalData.userStorage,
            ...userData
          };
        }
      } else {
        this.globalData.isLoginedFlag = false;
        this.globalData.isLogin = false;
        this.globalData.userInfo = { avatarUrl: "", nickName: "", openid: "", authMode: "", gender: "保密", birthday: "", healthDesc: "" };
      }
    } catch (e) {
      console.error('刷新登录状态失败', e);
      this.globalData.isLoginedFlag = false;
      this.globalData.isLogin = false;
    }
  },

  setUserInfo(info: Partial<{ avatarUrl: string; nickName: string; openid: string }>) {
    this.globalData.userInfo = { ...this.globalData.userInfo, ...info };
    wx.setStorageSync("userInfo", this.globalData.userInfo);
    this.saveUserData();
  },

  async loginWithWechat() {
    const oldUser = wx.getStorageSync("userInfo") || {};
    const legacyData = oldUser.openid && wx.getStorageSync(`userData_${oldUser.openid}`);
    const loginData = await serverWechatLogin();
    const openid = loginData.openid;
    this.globalData.userInfo = {
      avatarUrl: "",
      nickName: "",
      openid,
      authMode: "wechat",
      gender: "保密",
      birthday: "",
      healthDesc: ""
    };
    const serverPayload = await getServerUserData();
    const serverHasData = Boolean(serverPayload.userStorage && (
      serverPayload.userStorage.guardPatientList.length || serverPayload.userStorage.medicineList.length
    ));
    if (serverHasData) {
      this.globalData.userStorage = { ...createEmptyUserStorage(), ...(serverPayload.userStorage || {}) };
      this.globalData.userInfo = { ...this.globalData.userInfo, ...(serverPayload.userInfo || {}), openid, authMode: "wechat" };
    } else {
      this.globalData.userStorage = legacyData
        ? { ...createEmptyUserStorage(), ...legacyData }
        : createEmptyUserStorage();
    }

    this.globalData.isLoginedFlag = true;
    this.globalData.isLogin = true;
    wx.setStorageSync("isLoginedFlag", true);
    wx.setStorageSync("wechatLoginFlag", true);
    syncDailyMedicineRecords(this);
    this.persistLocalUserData();
    await this.saveUserDataToCloud();
    return { migrated: Boolean(!serverHasData && legacyData) };
  },

  loadUserData(openid: string) {
    if (!openid) return;
    this.globalData.userStorage = createEmptyUserStorage();
    const key = `userData_${openid}`;
    const userData = wx.getStorageSync(key);
    if (userData) {
      this.globalData.userStorage = {
        ...this.globalData.userStorage,
        ...userData
      };
    }
  },

  saveUserData() {
    this.persistLocalUserData();
    if (!this.globalData.isLogin || wx.getStorageSync("wechatLoginFlag") !== true) return;
    if (this.cloudSaveTimer) clearTimeout(this.cloudSaveTimer);
    this.cloudSaveTimer = setTimeout(() => {
      this.saveUserDataToCloud().catch(error => console.error("云端保存失败，已保留本地缓存", error));
    }, 300);
  },

  persistLocalUserData() {
    const openid = this.globalData.userInfo.openid;
    if (!openid) return;
    const key = `userData_${openid}`;
    wx.setStorageSync(key, this.globalData.userStorage);
    wx.setStorageSync("userInfo", this.globalData.userInfo);
  },

  async loadUserDataFromCloud() {
    if (!this.globalData.isLogin || !wx.getStorageSync("serverApiToken")) return;
    const payload = await getServerUserData();
    this.globalData.userStorage = { ...createEmptyUserStorage(), ...(payload.userStorage || {}) };
    this.globalData.userInfo = { ...this.globalData.userInfo, ...(payload.userInfo || {}), openid: this.globalData.userInfo.openid, authMode: "wechat" };
    syncDailyMedicineRecords(this);
    this.persistLocalUserData();
  },

  async saveUserDataToCloud() {
    if (!this.globalData.isLogin || !wx.getStorageSync("serverApiToken")) return;
    await saveServerUserData(this.globalData.userInfo, this.globalData.userStorage);
  },

  checkGuardianExist(): boolean {
    this.refreshLoginState();
    if (!this.globalData.isLogin || !this.globalData.userInfo.openid) {
      wx.showModal({
        title: "登录提示",
        content: "请先登录账号",
        confirmText: "去登录",
        success(res) {
          if (res.confirm) {
            wx.switchTab({ url: "/pages/mine/mine" });
          }
        }
      });
      return false;
    }
    return true;
  },

  hasGuardian(): boolean {
    return this.getGuardianList().length > 0;
  },

  getCurrentGuardId(): number {
    return this.globalData.userStorage.currentGuardId || 0;
  },

  getGuardianList() {
    return this.globalData.userStorage.guardPatientList || [];
  },

  // 过滤今日需服用药品（首页/打卡页）
  getCurrentMedicineList() {
    const guardId = this.getCurrentGuardId();
    const allMed = this.globalData.userStorage.medicineList || [];
    return allMed.filter(item => item.guardId === guardId && isNeedTakeToday(item.weekDays));
  }
})
