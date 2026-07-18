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

// 健康体征记录（health-edit共用结构）
type HealthRecord = {
  guardId: number;
  key: "height"|"weight"|"bp"|"spo2"|"bloodSugar"|"heartRate";
  label: string;
  value: string;
  unit: string;
  updateDate: string;
  icon: string;
};

// 药品结构（前面页面统一复用）
type MedicineItem = {
  id: number;
  guardId: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
};

Page({
  data: {
    targetGuardId: 0,
    patientInfo: null as GuardPatient | null,
    healthGrid: [] as HealthRecord[],
    medicinePlan: [] as MedicineItem[]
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

    // 2.筛选该患者全部体征数据
    const allHealth = storage.healthList as HealthRecord[] || [];
    const patientHealth = allHealth.filter(item => item.guardId === gid);

    // 3.筛选该患者用药数据
    const allMed = storage.medicineList as MedicineItem[] || [];
    const patientMed = allMed.filter(item => item.guardId === gid);

    this.setData({
      patientInfo: detail,
      healthGrid: patientHealth,
      medicinePlan: patientMed
    })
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
