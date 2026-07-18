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

  async onChangeAvatar(e: any) {
    const localPath = e.detail.avatarUrl;
    const app = getApp<IAppOption>();
    if (!wx.cloud || !app.globalData.userInfo.openid) return;
    wx.showLoading({ title: "上传头像中" });
    try {
      const result = await wx.cloud.uploadFile({
        cloudPath: `avatars/${app.globalData.userInfo.openid}-${Date.now()}.png`,
        filePath: localPath
      });
      this.setData({ avatarUrl: result.fileID });
      this.syncGlobal({ avatarUrl: result.fileID });
    } catch (error) {
      console.error("头像上传失败", error);
      wx.showToast({ title: "头像上传失败", icon: "none" });
    } finally {
      wx.hideLoading();
    }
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
    const app = getApp<IAppOption>();
    app.globalData.userInfo = { ...app.globalData.userInfo, ...partial };
    app.saveUserData();
  },

  async saveUserInfo() {
    const { nickName, avatarUrl } = this.data;
    if (!avatarUrl) return wx.showToast({ title: "请选择头像", icon: "none" });
    if (!nickName.trim()) return wx.showToast({ title: "昵称不能为空", icon: "none" });
    const app = getApp<IAppOption>();
    app.saveUserData();
    wx.showLoading({ title: "保存中" });
    try {
      await app.saveUserDataToCloud();
      wx.showToast({ title: "保存成功" });
      setTimeout(() => wx.navigateBack(), 800);
    } catch (error) {
      console.error("个人资料保存失败", error);
      wx.showToast({ title: "云端保存失败", icon: "none" });
    } finally {
      wx.hideLoading();
    }
  },

  cancelEdit() {
    wx.navigateBack();
  }
})
