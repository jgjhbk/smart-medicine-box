import { removeMedAlert } from "../../utils/alert-data";

type ManageMedicineItem = {
  id: number;
  guardId: number;
  name: string;
  takeTime: string;
  dose: string;
  dosageForm?: "片" | "胶囊" | "糖浆" | "散";
  administrationRoute?: "口服" | "含服" | "吸入" | "外用" | "滴眼" | "滴耳" | "静脉注射";
  cycle: string;
  weekDays: number[];
  period: "morning" | "noon" | "night";
  finished: boolean;
  expiryDate?: string;
  stock?: number;
};

Page({
  data: {
    allMedicines: [] as ManageMedicineItem[],
    showEditPopup: false,
    editId: null as number | null,
    formName: "",
    formTakeTime: "",
    formDoseIndex: 0,
    formDosageFormIndex: 0,
    formAdministrationRouteIndex: 0,
    formCycle: "",
    formPeriod: "morning",
    formWeekDays: [] as number[],
    formExpiryDate: "",
    formStock: "",
    activeId: 0,
    slideLocked: false,
    swipeStartX: 0,
    isSwiping: false,
    weekOptions: [
      { label: '周一', value: 1 },
      { label: '周二', value: 2 },
      { label: '周三', value: 3 },
      { label: '周四', value: 4 },
      { label: '周五', value: 5 },
      { label: '周六', value: 6 },
      { label: '周日', value: 7 }
    ],
    dosageFormOptions: ["片", "胶囊", "糖浆", "散"],
    administrationRouteOptions: ["口服", "含服", "吸入", "外用", "滴眼", "滴耳", "静脉注射"],
    doseOptions: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]
  },

  onLoad() {
    this.loadMedicines();
  },
  
  onShow() {
    this.loadMedicines();
    this.setData({ activeId: 0 });
  },

  loadMedicines() {
    const app = getApp<IAppOption>();
    const targetGuardId = app.getCurrentGuardId();
    const allList = app.globalData.userStorage.medicineList || [];
    const filterList = allList.filter((item) => item.guardId === targetGuardId);
    this.setData({ allMedicines: filterList });
  },

  touchStartItem(e: any) {
    const touch = e.touches[0];
    this.setData({
      swipeStartX: touch.clientX,
      isSwiping: false
    });
  },

  touchMoveItem(e: any) {
    const touch = e.touches[0];
    const deltaX = touch.clientX - this.data.swipeStartX;
    if (Math.abs(deltaX) > 10) {
      this.setData({ isSwiping: true });
    }
  },

  slideEnd(e: any) {
    const itemId = Number(e.currentTarget.dataset.id);
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - this.data.swipeStartX;
    
    if (this.data.isSwiping) {
      if (deltaX < -30) {
        if (this.data.activeId !== 0 && this.data.activeId !== itemId) {
          this.setData({ activeId: 0 }, () => {
            this.setData({ activeId: itemId });
          });
        } else {
          this.setData({ activeId: itemId });
        }
      } else if (deltaX > 30) {
        this.setData({ activeId: 0 });
      }
    }
    
    this.setData({
      isSwiping: false,
      swipeStartX: 0
    });
  },

  tapItem(e: any) {
    const itemId = Number(e.currentTarget.dataset.id);
    if (this.data.activeId === itemId) {
      this.setData({ activeId: 0 });
    } else {
      this.setData({ activeId: itemId });
    }
  },

  tapWrap() {
    this.setData({ activeId: 0 });
  },

  addMedicine() {
    this.setData({
      activeId: 0,
      showEditPopup: true,
      editId: null,
      formName: "",
      formTakeTime: "",
      formDoseIndex: 0,
      formDosageFormIndex: 0,
      formAdministrationRouteIndex: 0,
      formCycle: "",
      formPeriod: "morning",
      formWeekDays: [],
      formExpiryDate: "",
      formStock: ""
    });
  },

  editItem(e: any) {
    const id = Number(e.currentTarget.dataset.id);
    const item = this.data.allMedicines.find((i: ManageMedicineItem) => i.id === id);
    if (!item) return;
    const weekArr = Array.isArray(item.weekDays) ? item.weekDays : [];
    const numericDose = String(item.dose || "").match(/\d+/)?.[0] || "1";
    this.setData({ 
      activeId: 0,
      showEditPopup: true,
      editId: id,
      formName: item.name,
      formTakeTime: item.takeTime,
      formDoseIndex: Math.max(0, this.data.doseOptions.indexOf(numericDose)),
      formDosageFormIndex: Math.max(0, this.data.dosageFormOptions.indexOf(item.dosageForm || "片")),
      formAdministrationRouteIndex: Math.max(0, this.data.administrationRouteOptions.indexOf(item.administrationRoute || "口服")),
      formCycle: item.cycle,
      formPeriod: item.period,
      formWeekDays: weekArr,
      formExpiryDate: item.expiryDate || "",
      formStock: item.stock === undefined ? "" : String(item.stock)
    });
  },

  deleteItem(e: any) {
    const id = Number(e.currentTarget.dataset.id);
    this.setData({ activeId: 0 });
    
    wx.showModal({
      title: "确认删除",
      content: "删除后首页、用药打卡页面会同步移除该药品，确定删除？",
      success: (res) => {
        if (res.confirm) {
          const app = getApp();
          const fullList = app.globalData.userStorage.medicineList || [];
          const newList = fullList.filter((i: ManageMedicineItem) => i.id !== id);
          app.globalData.userStorage.medicineList = newList;
          removeMedAlert(id);
          app.saveUserData();
          this.loadMedicines();
        }
      }
    });
  },

  // 修复：点击方块切换选中
  clickWeek(e: any) {
    const val = Number(e.currentTarget.dataset.val);
    // 确保所有值都是数字类型
    const arr = this.data.formWeekDays.map(v => Number(v));
    const idx = arr.indexOf(val);
    if (idx > -1) {
      arr.splice(idx, 1);
    } else {
      arr.push(val);
    }
    arr.sort((a, b) => a - b);
    console.log("当前选中星期数组：", arr);
    this.setData({ formWeekDays: arr });
  },

  saveMedicine() {
    const app = getApp();
    const data = this.data;
    const name = data.formName.trim();
    const time = data.formTakeTime.trim();
    const dose = data.doseOptions[data.formDoseIndex];
    const dosageForm = data.dosageFormOptions[data.formDosageFormIndex] as ManageMedicineItem["dosageForm"];
    const administrationRoute = data.administrationRouteOptions[data.formAdministrationRouteIndex] as ManageMedicineItem["administrationRoute"];
    const cycle = data.formCycle.trim();
    const weekArr = data.formWeekDays;
    const period = data.formPeriod;
    const editId = data.editId;
    const expiryDate = data.formExpiryDate;
    const stock = Number(data.formStock);

    console.log("【保存校验】星期数组：", weekArr, "长度：", weekArr.length);
    const guardId = app.getCurrentGuardId();
    if (!name || !time || !dose || !cycle || !guardId || weekArr.length === 0 || !expiryDate || !Number.isFinite(stock) || stock < 0) {
      wx.showToast({ title: "请完善信息并选择服药星期", icon: "none" });
      return;
    }

    const list = app.globalData.userStorage.medicineList || [];
    const newList: ManageMedicineItem[] = list.slice();
    if (editId === null) {
      const maxId = newList.reduce((max, item) => Math.max(max, item.id), 0);
      newList.push({
        id: maxId + 1,
        guardId,
        name,
        takeTime: time,
        dose,
        dosageForm,
        administrationRoute,
        cycle,
        weekDays: weekArr,
        period: period as "morning" | "noon" | "night",
        finished: false,
        expiryDate,
        stock
      });
    } else {
      for (let i = 0; i < newList.length; i++) {
        if (newList[i].id === editId) {
          newList[i] = {
            ...newList[i],
            name,
            takeTime: time,
            dose,
            dosageForm,
            administrationRoute,
            cycle,
            weekDays: weekArr,
            period: period as "morning" | "noon" | "night",
            expiryDate,
            stock
          };
          break;
        }
      }
    }
    app.globalData.userStorage.medicineList = newList;
    app.saveUserData();
    this.loadMedicines();
    this.setData({ showEditPopup: false, activeId: 0 });
    wx.showToast({ title: "保存成功" });
  },

  closePopup() {
    this.setData({ showEditPopup: false });
  },

  inputName(e: any) { 
    this.setData({ formName: e.detail.value }); 
  },
  inputTime(e: any) {
    this.setData({ formTakeTime: e.detail.value });
  },
  changeDose(e: any) {
    this.setData({ formDoseIndex: Number(e.detail.value) });
  },
  changeDosageForm(e: any) {
    this.setData({ formDosageFormIndex: Number(e.detail.value) });
  },
  changeAdministrationRoute(e: any) {
    this.setData({ formAdministrationRouteIndex: Number(e.detail.value) });
  },
  inputCycle(e: any) { 
    this.setData({ formCycle: e.detail.value }); 
  },
  inputStock(e: any) {
    this.setData({ formStock: e.detail.value });
  },
  changeExpiryDate(e: any) {
    this.setData({ formExpiryDate: e.detail.value });
  },
  
  changePeriod(e: any) {
    const val = e.detail.value;
    const map = ["morning", "noon", "night"];
    this.setData({ formPeriod: map[val] as "morning" | "noon" | "night" });
  },

  noop() {}
})
