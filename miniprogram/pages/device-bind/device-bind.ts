import { bindDevice, DeviceSlot, getDeviceBindings, unbindDevice } from "../../utils/api-client";

type SlotView = DeviceSlot & { pickerIndex: number };

Page({
  data: {
    loading: true,
    saving: false,
    unbinding: false,
    deviceId: "med-device-001",
    guardians: [] as GuardPatientData[],
    guardianNames: [] as string[],
    guardianIndex: 0,
    medicines: [] as MedicineData[],
    medicineNames: ["未配置"],
    slots: [] as SlotView[],
    bound: false,
    updatedAt: ""
  },

  onLoad() {
    this.buildLocalOptions();
    this.loadBinding();
  },

  onShow() {
    this.buildLocalOptions();
  },

  buildLocalOptions() {
    const app = getApp<IAppOption>();
    const guardians = app.globalData.userStorage.guardPatientList || [];
    const currentId = app.getCurrentGuardId();
    const guardianIndex = Math.max(0, guardians.findIndex(item => item.id === currentId));
    const guardId = guardians[guardianIndex]?.id || 0;
    const medicines = (app.globalData.userStorage.medicineList || []).filter(item => item.guardId === guardId);
    const oldSlots = this.data.slots;
    const slots = Array.from({ length: 10 }, (_, index) => {
      const old = oldSlots[index];
      const medicineId = old?.medicineId || 0;
      const pickerIndex = medicineId ? medicines.findIndex(item => item.id === medicineId) + 1 : 0;
      return {
        slotIndex: index + 1,
        medicineId: pickerIndex > 0 ? medicineId : 0,
        medicineName: pickerIndex > 0 ? medicines[pickerIndex - 1].name : "未配置",
        pickerIndex: Math.max(0, pickerIndex)
      };
    });
    this.setData({
      guardians,
      guardianNames: guardians.map(item => item.name),
      guardianIndex,
      medicines,
      medicineNames: ["未配置", ...medicines.map(item => item.name)],
      slots
    });
  },

  async loadBinding() {
    try {
      const result = await getDeviceBindings();
      const binding = result.devices[0];
      if (!binding) return;
      const guardians = this.data.guardians;
      const guardianIndex = Math.max(0, guardians.findIndex(item => item.id === binding.guardId));
      const medicines = getApp<IAppOption>().globalData.userStorage.medicineList.filter(item => item.guardId === binding.guardId);
      const slots = Array.from({ length: 10 }, (_, index) => {
        const saved = binding.slots.find(item => item.slotIndex === index + 1);
        const pickerIndex = saved ? medicines.findIndex(item => item.id === saved.medicineId) + 1 : 0;
        return {
          slotIndex: index + 1,
          medicineId: pickerIndex > 0 && saved ? saved.medicineId : 0,
          medicineName: pickerIndex > 0 && saved ? saved.medicineName : "未配置",
          pickerIndex: Math.max(0, pickerIndex)
        };
      });
      this.setData({
        deviceId: binding.deviceId,
        guardianIndex,
        medicines,
        medicineNames: ["未配置", ...medicines.map(item => item.name)],
        slots,
        bound: true,
        updatedAt: binding.updatedAt || ""
      });
    } catch (error) {
      console.error("读取药箱绑定失败", error);
      wx.showToast({ title: "读取绑定失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  inputDeviceId(e: WechatMiniprogram.Input) {
    this.setData({ deviceId: e.detail.value });
  },

  scanDevice() {
    wx.scanCode({
      scanType: ["qrCode"],
      success: result => {
        const raw = String(result.result || "").trim();
        let deviceId = raw;
        const matched = raw.match(/[?&]deviceId=([^&#]+)/i);
        if (matched) {
          try {
            deviceId = decodeURIComponent(matched[1]);
          } catch (_) {
            deviceId = matched[1];
          }
        }
        if (!/^med-device-[a-zA-Z0-9_-]+$/.test(deviceId)) {
          wx.showModal({
            title: "无法识别",
            content: "这不是有效的智能药箱二维码，请扫描药箱上的设备二维码。",
            showCancel: false
          });
          return;
        }
        this.setData({ deviceId });
        wx.showToast({ title: "已识别药箱" });
      },
      fail: error => {
        if (!String(error.errMsg || "").includes("cancel")) {
          wx.showToast({ title: "扫码失败，请重试", icon: "none" });
        }
      }
    });
  },

  changeGuardian(e: WechatMiniprogram.PickerChange) {
    const guardianIndex = Number(e.detail.value);
    const guardId = this.data.guardians[guardianIndex]?.id || 0;
    const medicines = getApp<IAppOption>().globalData.userStorage.medicineList.filter(item => item.guardId === guardId);
    const slots = Array.from({ length: 10 }, (_, index) => ({
      slotIndex: index + 1,
      medicineId: 0,
      medicineName: "未配置",
      pickerIndex: 0
    }));
    this.setData({ guardianIndex, medicines, medicineNames: ["未配置", ...medicines.map(item => item.name)], slots });
  },

  changeSlot(e: WechatMiniprogram.PickerChange) {
    const slotIndex = Number(e.currentTarget.dataset.slot);
    const pickerIndex = Number(e.detail.value);
    const medicine = pickerIndex > 0 ? this.data.medicines[pickerIndex - 1] : undefined;
    const slots = this.data.slots.map(item => item.slotIndex === slotIndex ? {
      ...item,
      pickerIndex,
      medicineId: medicine?.id || 0,
      medicineName: medicine?.name || "未配置"
    } : item);
    this.setData({ slots });
  },

  async saveBinding() {
    if (this.data.saving) return;
    const deviceId = this.data.deviceId.trim();
    const guardian = this.data.guardians[this.data.guardianIndex];
    if (!deviceId) return wx.showToast({ title: "请输入设备编号", icon: "none" });
    if (!guardian) return wx.showToast({ title: "请选择监护对象", icon: "none" });
    const configured = this.data.slots.filter(item => item.medicineId > 0);
    const ids = configured.map(item => item.medicineId);
    if (new Set(ids).size !== ids.length) return wx.showToast({ title: "同一种药不能重复配置药槽", icon: "none" });
    this.setData({ saving: true });
    wx.showLoading({ title: "保存中" });
    try {
      await bindDevice({
        deviceId,
        guardId: guardian.id,
        slots: configured.map(({ slotIndex, medicineId, medicineName }) => ({ slotIndex, medicineId, medicineName }))
      });
      this.setData({ bound: true, updatedAt: new Date().toISOString() });
      wx.showToast({ title: "药箱绑定成功" });
    } catch (error) {
      wx.showModal({ title: "绑定失败", content: error instanceof Error ? error.message : "服务器请求失败", showCancel: false });
    } finally {
      wx.hideLoading();
      this.setData({ saving: false });
    }
  },

  unbindDevice() {
    if (!this.data.bound || this.data.unbinding) return;
    const deviceId = this.data.deviceId;
    wx.showModal({
      title: "取消绑定药箱",
      content: "取消后，药箱将停止自动同步和打卡。已有药品、服药记录和健康数据不会删除。",
      confirmText: "确认解绑",
      confirmColor: "#e5484d",
      success: async result => {
        if (!result.confirm) return;
        this.setData({ unbinding: true });
        wx.showLoading({ title: "解绑中" });
        try {
          await unbindDevice(deviceId);
          const slots = Array.from({ length: 10 }, (_, index) => ({
            slotIndex: index + 1,
            medicineId: 0,
            medicineName: "未配置",
            pickerIndex: 0
          }));
          this.setData({ bound: false, updatedAt: "", slots });
          wx.showToast({ title: "已取消绑定" });
        } catch (error) {
          wx.showModal({
            title: "解绑失败",
            content: error instanceof Error ? error.message : "服务器请求失败",
            showCancel: false
          });
        } finally {
          wx.hideLoading();
          this.setData({ unbinding: false });
        }
      }
    });
  }
});
