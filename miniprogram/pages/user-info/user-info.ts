interface UserInfo {
  avatarUrl: string;
  nickName: string;
  openid?: string;
  gender: string;
  birthday: string;
  healthDesc: string;
}

Page({
  data: {
    avatarUrl: "",
    nickName: "",
    gender: "保密",
    birthday: "",
    healthDesc: ""
  },

  onLoad() {
    this.loadUserInfo();
  },

  onShow() {
    this.loadUserInfo();
  },

  loadUserInfo() {
    const app = getApp();
    const globalUser = app.globalData.userInfo;
    if (globalUser && globalUser.openid) {
      this.setData({
        avatarUrl: globalUser.avatarUrl || "",
        nickName: globalUser.nickName || "",
        gender: globalUser.gender || "保密",
        birthday: globalUser.birthday || "",
        healthDesc: globalUser.healthDesc || ""
      });
    }
  },

  onChangeAvatar(e: any) {
    const avatarUrl = e.detail.avatarUrl;
    this.setData({ avatarUrl });
    this.syncGlobal({ avatarUrl });
  },
  onNickInput(e: any) {
    this.setData({ nickName: e.detail.value });
    this.syncGlobal({ nickName: e.detail.value });
  },
  onGenderChange(e: any) {
    this.setData({ gender: e.detail.value });
    this.syncGlobal({ gender: e.detail.value });
  },
  onBirthdayChange(e: any) {
    this.setData({ birthday: e.detail.value });
    this.syncGlobal({ birthday: e.detail.value });
  },
  onHealthInput(e: any) {
    this.setData({ healthDesc: e.detail.value });
    this.syncGlobal({ healthDesc: e.detail.value });
  },

  syncGlobal(partial: Partial<UserInfo>) {
    const app = getApp();
    app.globalData.userInfo = { ...app.globalData.userInfo, ...partial };
    wx.setStorageSync("userInfo", app.globalData.userInfo);
  },

  saveUserInfo() {
    const { nickName } = this.data;
    if (!nickName.trim()) return wx.showToast({ title: "昵称不能为空", icon: "none" });
    wx.showToast({ title: "保存成功" });
    setTimeout(() => wx.navigateBack(), 1200);
  },

  cancelEdit() {
    wx.navigateBack();
  }
})