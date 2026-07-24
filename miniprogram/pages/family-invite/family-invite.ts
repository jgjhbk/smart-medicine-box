import { acceptFamilyInvitation, getFamilyInvitation } from "../../utils/api-client";

Page({
  data: {
    token: "",
    loading: true,
    accepting: false,
    valid: false,
    ownerName: "",
    guardName: "",
    deviceId: ""
  },

  onLoad(options: Record<string, string>) {
    this.setData({ token: options.token || "" });
    this.loadInvitation();
  },

  async ensureLogin() {
    const app = getApp<IAppOption>();
    app.refreshLoginState();
    if (app.globalData.isLogin && wx.getStorageSync("serverApiToken")) return true;
    await app.loginWithWechat();
    return true;
  },

  async loadInvitation() {
    try {
      await this.ensureLogin();
      const result = await getFamilyInvitation(this.data.token);
      this.setData({ ...result, valid: true });
    } catch (error) {
      wx.showModal({
        title: "无法打开邀请",
        content: error instanceof Error ? error.message : "请先登录后重试",
        showCancel: false
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  async acceptInvite() {
    if (this.data.accepting || !this.data.valid) return;
    this.setData({ accepting: true });
    try {
      await acceptFamilyInvitation(this.data.token);
      wx.showModal({
        title: "加入成功",
        content: `你现在可以共同关注${this.data.guardName}的用药与健康情况。`,
        showCancel: false,
        success: () => wx.redirectTo({ url: "/pages/family-members/family-members" })
      });
    } catch (error) {
      wx.showModal({ title: "加入失败", content: error instanceof Error ? error.message : "请稍后重试", showCancel: false });
    } finally {
      this.setData({ accepting: false });
    }
  }
});
