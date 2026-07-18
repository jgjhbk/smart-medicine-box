import { isNeedTakeToday } from "./utils/medicine-filter";
import { syncDailyMedicineRecords } from "./utils/alert-data";

function createEmptyUserStorage() {
  return {
    guardPatientList: [] as GuardPatientData[],
    currentGuardId: 0,
    medicineList: [] as MedicineData[],
    takeRecordList: [] as TakeRecordData[],
    takeCount: { total: 0, finish: 0 },
    healthList: [] as any[]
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
      healthList: [] as any[]
    }
  },
  cloudSaveTimer: null as any,

  onLaunch() {
    if (wx.cloud) {
      // 使用当前小程序在开发者工具中选定的默认云环境，避免 AppID 切换后引用旧环境。
      wx.cloud.init({ traceUser: true });
    } else {
      console.error("当前基础库不支持微信云开发");
    }
    this.refreshLoginState();
    if (this.globalData.isLogin) {
      syncDailyMedicineRecords(this);
      this.loadUserDataFromCloud().catch(error => console.error("云端数据刷新失败", error));
    }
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
    if (!wx.cloud) throw new Error("当前基础库不支持微信云开发");
    const oldUser = wx.getStorageSync("userInfo") || {};
    const legacyData = oldUser.openid && wx.getStorageSync(`userData_${oldUser.openid}`);
    const loginResult = await wx.cloud.callFunction({ name: "login" });
    const loginData = loginResult.result as { openid?: string };
    if (!loginData || !loginData.openid) throw new Error("云函数未返回 OpenID");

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
    const cloudResult = await wx.cloud.callFunction({ name: "userData", data: { action: "get" } });
    const cloudPayload = cloudResult.result as { found?: boolean; data?: { userStorage?: IAppOption["globalData"]["userStorage"]; userInfo?: Partial<IAppOption["globalData"]["userInfo"]> } };
    if (cloudPayload.found && cloudPayload.data) {
      this.globalData.userStorage = { ...createEmptyUserStorage(), ...(cloudPayload.data.userStorage || {}) };
      this.globalData.userInfo = { ...this.globalData.userInfo, ...(cloudPayload.data.userInfo || {}), openid, authMode: "wechat" };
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
    return { migrated: Boolean(!cloudPayload.found && legacyData) };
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
    if (!this.globalData.isLogin || !wx.cloud) return;
    const result = await wx.cloud.callFunction({ name: "userData", data: { action: "get" } });
    const payload = result.result as { found?: boolean; data?: { userStorage?: IAppOption["globalData"]["userStorage"]; userInfo?: Partial<IAppOption["globalData"]["userInfo"]> } };
    if (!payload.found || !payload.data) return;
    this.globalData.userStorage = { ...createEmptyUserStorage(), ...(payload.data.userStorage || {}) };
    this.globalData.userInfo = { ...this.globalData.userInfo, ...(payload.data.userInfo || {}), openid: this.globalData.userInfo.openid, authMode: "wechat" };
    syncDailyMedicineRecords(this);
    this.persistLocalUserData();
  },

  async saveUserDataToCloud() {
    if (!wx.cloud || !this.globalData.isLogin) return;
    await wx.cloud.callFunction({
      name: "userData",
      data: {
        action: "save",
        userStorage: this.globalData.userStorage,
        userInfo: this.globalData.userInfo
      }
    });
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
