// app.ts
App({
  globalData: {
    userInfo: {
      avatarUrl: "",
      nickName: "",
      openid: ""
    },
    isLogin: false,
    userStorage: {
      guardPatientList: [] as Array<{
        id: number;
        name: string;
        phone: string;
        relation: string;
      }>,
      currentGuardId: 0,  // 改为数字类型
      medicineList: [] as Array<{
        id: number;
        guardId: number;
        name: string;
        takeTime: string;
        dose: string;
        cycle: string;
        period: "morning" | "noon" | "night";
        finished: boolean;
      }>,
      takeRecordList: [] as Array<{
        guardId: number;
        name: string;
        time: string;
      }>,
      takeCount: { total: 0, finish: 0 },
      healthList: [] as any[]
    }
  },

  onLaunch() {
    this.refreshLoginState();
  },

  // 刷新登录状态
  refreshLoginState() {
    try {
      const storageUser = wx.getStorageSync("userInfo");
      if (storageUser && storageUser.openid) {
        this.globalData.userInfo = { 
          ...this.globalData.userInfo, 
          ...storageUser 
        };
        this.globalData.isLogin = true;
        
        // 加载用户数据
        const key = `userData_${storageUser.openid}`;
        const userData = wx.getStorageSync(key);
        if (userData) {
          this.globalData.userStorage = {
            ...this.globalData.userStorage,
            ...userData
          };
        }
      } else {
        // 未登录状态
        this.globalData.isLogin = false;
        this.globalData.userInfo = { avatarUrl: "", nickName: "", openid: "" };
        // 保留 userStorage 数据，不清空
      }
    } catch (e) {
      console.error('刷新登录状态失败', e);
      this.globalData.isLogin = false;
    }
  },

  // 设置用户信息（登录时调用）
  setUserInfo(info: Partial<{ avatarUrl: string; nickName: string; openid: string }>) {
    this.globalData.userInfo = { ...this.globalData.userInfo, ...info };
    this.globalData.isLogin = true;
    wx.setStorageSync("userInfo", this.globalData.userInfo);
    this.loadUserData(this.globalData.userInfo.openid);
  },

  // 加载用户数据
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

  // 保存用户数据
  saveUserData() {
    const openid = this.globalData.userInfo.openid;
    if (!openid) return;
    const key = `userData_${openid}`;
    wx.setStorageSync(key, this.globalData.userStorage);
  },

  // 核心校验方法：检查登录和监护
  checkGuardianExist(): boolean {
    // 刷新状态，确保数据最新
    this.refreshLoginState();
    
    // 一级校验：未登录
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

  // 获取当前监护对象ID
  getCurrentGuardId(): number {
    return this.globalData.userStorage.currentGuardId || 0;
  },

  // 获取当前监护对象列表
  getGuardianList() {
    return this.globalData.userStorage.guardPatientList || [];
  },

  // 获取当前监护的药品列表
  getCurrentMedicineList() {
    const guardId = this.getCurrentGuardId();
    return this.globalData.userStorage.medicineList.filter(
      item => item.guardId === guardId
    );
  }
})