import {
  acceptFamilyInvitation,
  createFamilyInvitation,
  FamilyMember,
  getDeviceBindings,
  getFamilyMembers,
  getSharedDevices,
  removeFamilyMember,
  SharedDevice
} from "../../utils/api-client";

Page({
  data: {
    loading: true,
    deviceId: "",
    members: [] as FamilyMember[],
    sharedDevices: [] as SharedDevice[],
    inviteToken: "",
    expiresAt: "",
    joinToken: "",
    joining: false
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    if (this.data.deviceId) this.loadMembers();
  },

  async loadData() {
    try {
      const [bindingResult, sharedResult] = await Promise.all([
        getDeviceBindings(),
        getSharedDevices()
      ]);
      const deviceId = bindingResult.devices[0]?.deviceId || "";
      this.setData({ deviceId, sharedDevices: sharedResult.devices });
      if (deviceId) {
        await Promise.all([this.loadMembers(), this.prepareInvitation()]);
      }
    } catch (error) {
      wx.showToast({ title: error instanceof Error ? error.message : "加载失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadMembers() {
    if (!this.data.deviceId) return;
    const result = await getFamilyMembers(this.data.deviceId);
    this.setData({ members: result.members });
  },

  async prepareInvitation() {
    if (!this.data.deviceId) return;
    const result = await createFamilyInvitation(this.data.deviceId);
    this.setData({ inviteToken: result.token, expiresAt: result.expiresAt });
  },

  copyInvitation() {
    if (!this.data.inviteToken) return wx.showToast({ title: "邀请码生成中", icon: "none" });
    wx.setClipboardData({
      data: this.data.inviteToken,
      success: () => wx.showToast({ title: "邀请码已复制" })
    });
  },

  inputJoinToken(e: WechatMiniprogram.Input) {
    this.setData({ joinToken: e.detail.value.trim() });
  },

  async joinFamily() {
    const token = this.data.joinToken.trim();
    if (!token) return wx.showToast({ title: "请输入邀请码", icon: "none" });
    if (this.data.joining) return;
    this.setData({ joining: true });
    try {
      const result = await acceptFamilyInvitation(token);
      this.setData({ joinToken: "" });
      await this.loadData();
      wx.showModal({
        title: "加入成功",
        content: `你现在可以查看${result.guardName}的用药和健康数据。`,
        showCancel: false
      });
    } catch (error) {
      wx.showModal({
        title: "加入失败",
        content: error instanceof Error ? error.message : "请检查邀请码是否正确",
        showCancel: false
      });
    } finally {
      this.setData({ joining: false });
    }
  },

  removeMember(e: WechatMiniprogram.TouchEvent) {
    const memberId = Number(e.currentTarget.dataset.id);
    wx.showModal({
      title: "移除家庭成员",
      content: "移除后，该成员将无法继续查看药箱和监护对象数据。",
      success: async result => {
        if (!result.confirm) return;
        try {
          await removeFamilyMember(memberId);
          await this.loadMembers();
          wx.showToast({ title: "已移除" });
        } catch (error) {
          wx.showToast({ title: error instanceof Error ? error.message : "移除失败", icon: "none" });
        }
      }
    });
  },

  openSharedDevice(e: WechatMiniprogram.TouchEvent) {
    const deviceId = String(e.currentTarget.dataset.device || "");
    wx.navigateTo({ url: `/pages/shared-family-data/shared-family-data?deviceId=${encodeURIComponent(deviceId)}` });
  },

});
