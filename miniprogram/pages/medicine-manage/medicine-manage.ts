type ManageMedicineItem = {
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
    allMedicines: [] as ManageMedicineItem[],
    showEditPopup: false,
    editId: null as number | null,
    formName: "",
    formTakeTime: "",
    formDose: "",
    formCycle: "",
    formPeriod: "morning",
    activeId: 0,
    slideLocked: false,
    swipeStartX: 0,
    isSwiping: false
  },

  onLoad() {
    this.loadMedicines();
  },
  
  onShow() {
    this.loadMedicines();
    this.setData({ activeId: 0 });
  },

  loadMedicines() {
    const app = getApp();
    // 统一从全局账号缓存读取选中监护ID，和监护页同源，无数据不同步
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
      formDose: "",
      formCycle: "",
      formPeriod: "morning"
    });
  },

  editItem(e: any) {
    const id = Number(e.currentTarget.dataset.id);
    const item = this.data.allMedicines.find((i: ManageMedicineItem) => i.id === id);
    if (!item) return;
    
    this.setData({ 
      activeId: 0,
      showEditPopup: true,
      editId: id,
      formName: item.name,
      formTakeTime: item.takeTime,
      formDose: item.dose,
      formCycle: item.cycle,
      formPeriod: item.period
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
          app.saveUserData();
          this.loadMedicines();
        }
      }
    });
  },

  saveMedicine() {
    const app = getApp();
    const { formName, formTakeTime, formDose, formCycle, formPeriod, editId } = this.data;
    const currentGid = app.getCurrentGuardId();
    // 统一全局获取选中监护，不会出现gid=0
    if (!formName || !formTakeTime || !formDose || !formCycle || !currentGid) {
      wx.showToast({ title: "请完善信息，监护对象不能为空", icon: "none" });
      return;
    }

    const fullList = app.globalData.userStorage.medicineList || [];
    let newList: ManageMedicineItem[] = [...fullList];
    if (editId === null) {
      // 新增药品
      const maxId = newList.length ? Math.max(...newList.map((i: ManageMedicineItem) => i.id)) : 0;
      newList.push({
        id: maxId + 1,
        guardId: currentGid,
        name: formName,
        takeTime: formTakeTime,
        dose: formDose,
        cycle: formCycle,
        period: formPeriod as "morning" | "noon" | "night",
        finished: false
      });
    } else {
      // 编辑药品
      newList = newList.map((item: ManageMedicineItem) => {
        if (item.id === editId) {
          return { 
            ...item, 
            name: formName, 
            takeTime: formTakeTime, 
            dose: formDose, 
            cycle: formCycle, 
            period: formPeriod as "morning" | "noon" | "night" 
          };
        }
        return item;
      });
    }
    // 更新全局并持久化账号数据
    app.globalData.userStorage.medicineList = newList;
    app.saveUserData();
    
    this.loadMedicines();
    this.setData({ 
      showEditPopup: false, 
      activeId: 0 
    });
    wx.showToast({ title: "保存成功" });
  },

  closePopup() {
    this.setData({ showEditPopup: false });
  },

  inputName(e: any) { this.setData({ formName: e.detail.value }); },
  inputTime(e: any) { this.setData({ formTakeTime: e.detail.value }); },
  inputDose(e: any) { this.setData({ formDose: e.detail.value }); },
  inputCycle(e: any) { this.setData({ formCycle: e.detail.value }); },
  
  changePeriod(e: any) {
    const value = e.detail.value;
    const periodMap = ['morning', 'noon', 'night'];
    this.setData({ formPeriod: periodMap[value] as "morning" | "noon" | "night" });
  }
})