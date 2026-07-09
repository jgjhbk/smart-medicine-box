type ManageMedicineItem = {
  id: number;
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
    const list = wx.getStorageSync("medicineList") || [];
    this.setData({ allMedicines: list });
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
          const newList = this.data.allMedicines.filter((i: ManageMedicineItem) => i.id !== id);
          wx.setStorageSync("medicineList", newList);
          this.setData({ allMedicines: newList });
        }
      }
    });
  },

  saveMedicine() {
    const { formName, formTakeTime, formDose, formCycle, formPeriod, editId, allMedicines } = this.data;
    if (!formName || !formTakeTime || !formDose || !formCycle) {
      wx.showToast({ title: "请填写完整信息", icon: "none" });
      return;
    }

    let newList: ManageMedicineItem[] = [...allMedicines];
    if (editId === null) {
      const maxId = newList.length ? Math.max(...newList.map((i: ManageMedicineItem) => i.id)) : 0;
      newList.push({
        id: maxId + 1,
        name: formName,
        takeTime: formTakeTime,
        dose: formDose,
        cycle: formCycle,
        period: formPeriod as "morning" | "noon" | "night",
        finished: false
      });
    } else {
      newList = newList.map((item: ManageMedicineItem) => {
        if (item.id === editId) {
          return { ...item, name: formName, takeTime: formTakeTime, dose: formDose, cycle: formCycle, period: formPeriod as "morning" | "noon" | "night" };
        }
        return item;
      });
    }
    wx.setStorageSync("medicineList", newList);
    this.setData({ 
      allMedicines: newList, 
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
  
  // 修复：picker 的 bindchange 事件返回的是 e.detail.value
  changePeriod(e: any) {
    const value = e.detail.value;  // picker 选中的索引
    const periodMap = ['morning', 'noon', 'night'];
    this.setData({ formPeriod: periodMap[value] as "morning" | "noon" | "night" });
  }
})