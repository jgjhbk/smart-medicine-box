import { getGuardHealthList, HealthItem } from "../../utils/health-data";

// 监护对象基础类型（和guard-manage保持字段统一）
interface GuardPatient {
  id: number
  name: string
  phone: string
  disease: string
  age?: string
  gender?: string
  height?: string
  weight?: string
  bp?: string
  spo2?: string
  bloodSugar?: string
  heartRate?: string
  medicineList?: {name:string, dosage:string}[]
  relation?: string
  liveAlone?: string
  dietNote?: string
  bodyStatus?: string
}

// 药品结构（前面页面统一复用）
type MedicineItem = {
  id: number;
  guardId: number;
  name: string;
  takeTime: string;
  dose: string;
  dosageForm?: "片" | "胶囊" | "糖浆" | "散";
  administrationRoute?: "口服" | "含服" | "吸入" | "外用" | "滴眼" | "滴耳" | "静脉注射";
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
};

type MedicinePlanView = MedicineItem & {
  doseText: string;
  detailText: string;
};

Page({
  data: {
    targetGuardId: 0,
    patientInfo: null as GuardPatient | null,
    healthGrid: [] as HealthItem[],
    heartHistory: [] as HealthItem[],
    heartHistoryExpanded: false,
    medicinePlan: [] as MedicinePlanView[]
  },

  onLoad(options: {id:string}) {
    const gid = Number(options.id);
    this.setData({ targetGuardId: gid });
    this.loadPageSource(gid);
  },

  onShow() {
    if(this.data.targetGuardId > 0) {
      this.loadPageSource(this.data.targetGuardId);
    }
  },

  loadPageSource(gid: number) {
    // 1.读取监护对象基础信息
    const storage = getApp().globalData.userStorage;
    const patientCache = storage.guardPatientList as GuardPatient[] || [];
    const detail = patientCache.find(item => item.id === gid) ?? null;

    // 2.每项健康指标只展示最近一次记录，历史数据仍用于看板趋势图
    const allHealth = storage.healthList as HealthItem[] || [];
    const patientHealth = getGuardHealthList(allHealth, gid);
    const heartHistory = allHealth
      .filter(item => item.guardId === gid && item.key === "heart")
      .sort((a, b) => b.updateDate.localeCompare(a.updateDate))
      .slice(1);

    // 3.筛选该患者用药数据
    const allMed = storage.medicineList as MedicineItem[] || [];
    const patientMed = allMed
      .filter(item => item.guardId === gid)
      .map(item => {
        const rawDose = String(item.dose || "");
        const doseNumber = rawDose.match(/\d+(?:\.\d+)?/)?.[0] || rawDose;
        const doseText = item.dosageForm ? `${doseNumber}${item.dosageForm}` : rawDose;
        const detailText = [
          item.takeTime,
          item.administrationRoute || "口服",
          item.cycle || "按计划服用"
        ].filter(Boolean).join(" · ");
        return { ...item, doseText, detailText };
      });

    this.setData({
      patientInfo: detail,
      healthGrid: patientHealth,
      heartHistory,
      medicinePlan: patientMed
    })
  },

  toggleHeartHistory(e: WechatMiniprogram.TouchEvent) {
    if (e.currentTarget.dataset.key !== "heart") return;
    if (!this.data.heartHistory.length) {
      wx.showToast({ title: "暂无更早心率记录", icon: "none" });
      return;
    }
    this.setData({ heartHistoryExpanded: !this.data.heartHistoryExpanded });
  },

  goBack() {
    wx.navigateBack();
  },

  goEdit() {
    wx.navigateTo({
      url: `/pages/patient-edit/patient-edit?id=${this.data.targetGuardId}`
    })
  }
})
