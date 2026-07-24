interface UserInfo {
  avatarUrl: string;
  nickName: string;
  openid?: string;
  gender: string;
  birthday: string;
}

import { uploadServerAvatar } from "../../utils/api-client";

Page({
  data: {
    avatarUrl: "",
    nickName: "",
    gender: "保密",
    birthday: ""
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
        birthday: globalUser.birthday || ""
      });
    }
  },

  async onChangeAvatar(e: any) {
    const localPath = e.detail.avatarUrl;
    const app = getApp<IAppOption>();
    if (!app.globalData.userInfo.openid) return;
    wx.showLoading({ title: "上传头像中" });
    try {
      const avatarUrl = await uploadServerAvatar(localPath);
      this.setData({ avatarUrl });
      this.syncGlobal({ avatarUrl });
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
  syncGlobal(partial: Partial<UserInfo>) {
    const app = getApp<IAppOption>();
    app.globalData.userInfo = { ...app.globalData.userInfo, ...partial };
    app.saveUserData();
  },

  async saveUserInfo(e?: WechatMiniprogram.FormSubmit) {
    // nickname 类型由微信原生选择器写入时，bindinput 在部分基础库中不会及时触发。
    // 提交时以表单中的真实输入值为准，再同步到页面及全局数据。
    const submittedName = e && e.detail && e.detail.value
      ? String(e.detail.value.nickName || "").trim()
      : "";
    const nickName = submittedName || this.data.nickName.trim();
    const { avatarUrl } = this.data;
    if (!avatarUrl) return wx.showToast({ title: "请选择头像", icon: "none" });
    if (!nickName) return wx.showToast({ title: "昵称不能为空", icon: "none" });
    const app = getApp<IAppOption>();
    this.setData({ nickName });
    app.globalData.userInfo = { ...app.globalData.userInfo, nickName };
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
