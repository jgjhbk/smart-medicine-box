import { getAlertList, markAlertRead, AlertItem } from "../../utils/alert-data";

Page({
  data: {
    alertList: [] as AlertItem[],
    renderAlertList: [] as AlertItem[],
    userAvatar: "",
    userName: "",
    isLogin: false,
    isLoggingIn: false,
    guardianCount: 0,
    medicineCount: 0,
    todayTaskCount: 0,
    finishCount: 0
  },

  onLoad() {
    this.checkLoginStatus();
    this.loadAlertData();
  },

  onShow() {
    this.checkLoginStatus();
    this.loadAlertData();
    this.loadStatistics();
  },

  checkLoginStatus() {
    const app = getApp<IAppOption>();
    app.refreshLoginState();
    const isLogin = app.globalData.isLogin;
    const userInfo = app.globalData.userInfo;

    if (isLogin && userInfo.openid) {
      this.setData({
        userAvatar: userInfo.avatarUrl || "",
        userName: userInfo.nickName || "用户",
        isLogin: true
      });
    } else {
      this.setData({
        userAvatar: "",
        userName: "",
        isLogin: false
      });
    }
  },

  async doWechatLogin() {
    if (this.data.isLoggingIn) return;
    const app = getApp<IAppOption>();
    this.setData({ isLoggingIn: true });
    wx.showLoading({ title: "登录并同步中" });
    try {
      const result = await app.loginWithWechat();
      this.checkLoginStatus();
      this.loadStatistics();
      this.loadAlertData();
      wx.showToast({ title: result.migrated ? "旧数据已迁移" : "微信登录成功" });
      const userInfo = app.globalData.userInfo;
      if (!userInfo.avatarUrl || !userInfo.nickName || userInfo.nickName === "微信用户") {
        setTimeout(() => wx.navigateTo({ url: "/pages/user-info/user-info?firstLogin=1" }), 600);
      }
    } catch (error) {
      console.error("微信登录失败", error);
      wx.showModal({
        title: "登录失败",
        content: error instanceof Error ? error.message : "请确认服务器 API 已启动并完成微信 AppSecret 配置。",
        showCancel: false
      });
    } finally {
      wx.hideLoading();
      this.setData({ isLoggingIn: false });
    }
  },

  loadAlertData() {
    const alertData = getAlertList();
    this.setData({ alertList: alertData }, () => this.sortAlert());
  },

  loadStatistics() {
    const app = getApp<IAppOption>();
    if (!app.globalData.isLogin) {
      this.setData({ guardianCount: 0, medicineCount: 0, todayTaskCount: 0, finishCount: 0 });
      return;
    }
    const storage = app.globalData.userStorage;
    const guardianCount = storage.guardPatientList?.length || 0;
    const currentGuardId = storage.currentGuardId || 0;
    const medicineList = storage.medicineList?.filter(i => i.guardId === currentGuardId) || [];
    this.setData({
      guardianCount,
      medicineCount: medicineList.length,
      todayTaskCount: medicineList.length,
      finishCount: medicineList.filter(i => i.finished).length
    });
  },

  onChooseAvatar() {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    wx.navigateTo({ url: "/pages/user-info/user-info" });
  },

  goUserInfo() {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    wx.navigateTo({ url: "/pages/user-info/user-info" });
  },

  goGuardManage() {
    const app = getApp<IAppOption>();
    const valid = app.checkGuardianExist();
    if (!valid) return;
    wx.navigateTo({ url: "/pages/guard-manage/guard-manage" });
  },

  goMedicineManage() {
    const app = getApp<IAppOption>();
    const valid = app.checkGuardianExist();
    if (!valid) return;
    const guardianList = app.globalData.userStorage.guardPatientList;
    if (!guardianList || guardianList.length === 0) {
      wx.showModal({
        title: "提示",
        content: "请先添加监护对象",
        confirmText: "去添加",
        success(res) {
          if (res.confirm) wx.navigateTo({ url: "/pages/guard-manage/guard-manage" });
        }
      });
      return;
    }
    wx.navigateTo({ url: "/pages/medicine-manage/medicine-manage" });
  },

  goDeviceBind() {
    const app = getApp<IAppOption>();
    if (!app.checkGuardianExist()) return;
    if (!app.hasGuardian()) {
      wx.showToast({ title: "请先添加监护对象", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/device-bind/device-bind" });
  },

  goFamilyMembers() {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    wx.navigateTo({ url: "/pages/family-members/family-members" });
  },

  goMedicineRecords() {
    const app = getApp<IAppOption>();
    if (!app.checkGuardianExist()) return;
    if (!app.hasGuardian() || !app.getCurrentGuardId()) {
      wx.showToast({ title: "请先添加并选择监护对象", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/statistics/statistics" });
  },

  goMessageSettings() {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    wx.navigateTo({ url: "/pages/message-settings/message-settings" });
  },

  logout() {
    if (!this.data.isLogin) return wx.showToast({ title: "您尚未登录", icon: "none" });
    wx.showModal({
      title: "提示",
      content: "确定退出登录吗？退出不会删除您的个人资料、监护与药品数据",
      success: (res) => {
        if (res.confirm) this.doLogout();
      }
    });
  },

  doLogout() {
    const app = getApp<IAppOption>();
    wx.removeStorageSync("tempAvatar");
    wx.removeStorageSync("isLoginedFlag");
    wx.removeStorageSync("wechatLoginFlag");
    wx.removeStorageSync("serverApiToken");
    app.globalData.isLoginedFlag = false;
    app.globalData.isLogin = false;
    app.globalData.userInfo = { avatarUrl: "", nickName: "", openid: "", authMode: "", gender: "保密", birthday: "", healthDesc: "" };
    this.setData({
      userAvatar: "",
      userName: "",
      isLogin: false,
      guardianCount: 0,
      medicineCount: 0,
      todayTaskCount: 0,
      finishCount: 0
    });
    wx.showToast({ title: "退出登录成功" });
    wx.switchTab({ url: "/pages/index/index" });
  },

  sortAlert() {
    const arr = this.data.alertList.slice();
    arr.sort((a, b) => {
      // 未读全部置顶
      if (a.read !== b.read) return Number(a.read) - Number(b.read);
      // 同状态下红色danger排在橙色warn前面
      if (a.level === "danger" && b.level === "warn") return -1;
      if (a.level === "warn" && b.level === "danger") return 1;
      return 0;
    });
    this.setData({ renderAlertList: arr });
  },

  markRead(e: any) {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    const aid = Number(e.currentTarget.dataset.aid);
    const list = this.data.alertList.slice();
    const target = list.find(i => i.id === aid);
    if (!target || target.read) return wx.showToast({ title: "已读", icon: "none" });
    target.read = true;
    markAlertRead(aid);
    this.setData({ alertList: list }, () => {
      this.sortAlert();
      wx.showToast({ title: "已标记为已读" });
      // 动态漏服预警跳转打卡页面
      wx.switchTab({ url: "/pages/medicine/medicine" });
    });
  },

  viewAllAlerts() {
    if (!this.data.isLogin) return wx.showToast({ title: "请先登录", icon: "none" });
    const unread = this.data.alertList.filter(i => !i.read).length;
    wx.showModal({
      title: "用药预警",
      content: `共有${this.data.alertList.length}条预警，其中${unread}条未读`,
      confirmText: "知道了",
      showCancel: false
    });
  }
})
