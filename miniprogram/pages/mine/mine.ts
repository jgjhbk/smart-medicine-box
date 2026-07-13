import { getAlertList, AlertItem } from "../../utils/alert-data";

interface UserInfo {
  avatarUrl: string;
  nickName: string;
  openid?: string;
}
interface Account {
  uid: string;
  pwd: string;
}

Page({
  data: {
    alertList: [] as AlertItem[],
    renderAlertList: [] as AlertItem[],
    userAvatar: "",
    userName: "",
    isLogin: false,
    inputUid: "",
    inputPwd: "",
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
    this.setData({ inputUid: "", inputPwd: "" });
  },

  checkLoginStatus() {
    const app = getApp();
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

  uidInput(e: any) {
    this.setData({ inputUid: e.detail.value.trim() });
  },
  pwdInput(e: any) {
    this.setData({ inputPwd: e.detail.value.trim() });
  },

  register() {
    const { inputUid, inputPwd } = this.data;
    if (!inputUid || !inputPwd) {
      return wx.showToast({ title: "ID和密码不能为空", icon: "none" });
    }
    if (inputUid.length < 4 || inputUid.length > 16) {
      return wx.showToast({ title: "账号ID需4~16位", icon: "none" });
    }
    if (inputPwd.length < 6 || inputPwd.length > 16) {
      return wx.showToast({ title: "密码需6~16位", icon: "none" });
    }
    let accountList: Account[] = wx.getStorageSync("accountList") || [];
    if (accountList.find(item => item.uid === inputUid)) {
      return wx.showToast({ title: "该ID已注册", icon: "none" });
    }
    accountList.push({ uid: inputUid, pwd: inputPwd });
    wx.setStorageSync("accountList", accountList);
    wx.showToast({ title: "注册成功，请登录" });
  },

  doLogin() {
    const { inputUid, inputPwd } = this.data;
    if (!inputUid || !inputPwd) {
      return wx.showToast({ title: "请填写ID和密码", icon: "none" });
    }
    if (inputUid.length < 4 || inputUid.length > 16) {
      return wx.showToast({ title: "账号ID需4~16位", icon: "none" });
    }
    if (inputPwd.length < 6 || inputPwd.length > 16) {
      return wx.showToast({ title: "密码需6~16位", icon: "none" });
    }
    const accountList: Account[] = wx.getStorageSync("accountList") || [];
    const target = accountList.find(item => item.uid === inputUid);
    if (!target || target.pwd !== inputPwd) {
      return wx.showToast({ title: "ID或密码错误", icon: "none" });
    }
    const app = getApp();
    app.setUserInfo({ openid: inputUid });
    this.checkLoginStatus();
    this.loadStatistics();
    wx.showToast({ title: "登录成功" });
    setTimeout(() => {
      wx.navigateTo({ url: "/pages/user-info/user-info" });
    }, 800);
  },

  loadAlertData() {
    const alertData = getAlertList();
    this.setData({ alertList: alertData }, () => this.sortAlert());
  },

  loadStatistics() {
    const app = getApp();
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
    const app = getApp();
    const valid = app.checkGuardianExist();
    if (!valid) return;
    wx.navigateTo({ url: "/pages/guard-manage/guard-manage" });
  },

  goMedicineManage() {
    const app = getApp();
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
    const app = getApp();
    wx.removeStorageSync("tempAvatar");
    wx.removeStorageSync("isLoginedFlag");
    app.globalData.isLoginedFlag = false;
    app.globalData.isLogin = false;
    app.globalData.userInfo = { avatarUrl: "", nickName: "", openid: "" };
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
    const arr = [...this.data.alertList];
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
    const list = [...this.data.alertList];
    const target = list.find(i => i.id === aid);
    if (!target || target.read) return wx.showToast({ title: "已读", icon: "none" });
    target.read = true;
    this.setData({ alertList: list }, () => {
      this.sortAlert();
      wx.showToast({ title: "已标记为已读" });
      // 动态漏服预警跳转打卡页面
      if (aid > 1000000000000) {
        wx.navigateTo({ url: "/pages/task-check/task-check" });
      }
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