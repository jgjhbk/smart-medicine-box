import { isNeedTakeToday } from "./utils/medicine-filter";
App({
  globalData: {
    userInfo: {
      avatarUrl: "",
      nickName: "",
      openid: ""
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

  onLaunch() {
    this.refreshLoginState();
  },

  refreshLoginState() {
    try {
      const storageUser = wx.getStorageSync("userInfo");
      const loginFlag = wx.getStorageSync("isLoginedFlag");
      if (storageUser && storageUser.openid && loginFlag === true) {
        this.globalData.userInfo = {
          ...this.globalData.userInfo,
          ...storageUser
        };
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
        this.globalData.userInfo = { avatarUrl: "", nickName: "", openid: "" };
      }
    } catch (e) {
      console.error('刷新登录状态失败', e);
      this.globalData.isLoginedFlag = false;
      this.globalData.isLogin = false;
    }
  },

  setUserInfo(info: Partial<{ avatarUrl: string; nickName: string; openid: string }>) {
    const localUser = wx.getStorageSync("userInfo") || {};
    const finalUser = {
      ...localUser,
      ...info
    };
    this.globalData.userInfo = finalUser;
    this.globalData.isLoginedFlag = true;
    this.globalData.isLogin = true;
    wx.setStorageSync("userInfo", this.globalData.userInfo);
    wx.setStorageSync("isLoginedFlag", true);
    this.loadUserData(this.globalData.userInfo.openid);
  },

  loadUserData(openid: string) {
    if (!openid) return;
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
    const openid = this.globalData.userInfo.openid;
    if (!openid) return;
    const key = `userData_${openid}`;
    wx.setStorageSync(key, this.globalData.userStorage);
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