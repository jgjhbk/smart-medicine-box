interface PatientForm {
  id: number
  name: string
  age: string
  gender: string
  phone: string
  chronicDisease: string
  relation: string
  liveAlone: string
  bodyStatus: string
}

Page({
  data: {
    editId: 0,
    // 下拉选项
    genderList: ["男", "女"],
    liveList: ["是", "否"],
    form: {
      id: 0,
      name: "",
      age: "",
      gender: "",
      genderIndex: 0,
      phone: "",
      chronicDisease: "",
      relation: "",
      liveAlone: "",
      liveAloneIndex: 0,
      bodyStatus: ""
    } as PatientForm & { genderIndex: number; liveAloneIndex: number }
  },

  onLoad(options: { id: string }) {
    const pid = Number(options.id);
    this.setData({ editId: pid });
    // 编辑模式回填数据
    if (pid !== 0) {
      // 从全局读取
      const app = getApp();
      const allList = app.globalData.userStorage.guardPatientList || [];
      const target = allList.find((item: PatientForm) => item.id === pid);
      if (target) {
        let gIdx = 0;
        let lIdx = 0;
        if (target.gender === "女") gIdx = 1;
        if (target.liveAlone === "是") lIdx = 0;
        else lIdx = 1;
        this.setData({
          form: {
            ...target,
            genderIndex: gIdx,
            liveAloneIndex: lIdx
          }
        });
      }
    }
  },

  // 输入框双向绑定
  inputChange(e: any) {
    const key = e.currentTarget.dataset.key;
    const val = e.detail.value;
    this.setData({ [`form.${key}`]: val });
  },

  // 性别选择
  genderChange(e: any) {
    const idx = e.detail.value;
    this.setData({
      "form.genderIndex": idx,
      "form.gender": this.data.genderList[idx]
    });
  },

  // 是否独居选择
  liveChange(e: any) {
    const idx = e.detail.value;
    this.setData({
      "form.liveAloneIndex": idx,
      "form.liveAlone": this.data.liveList[idx]
    });
  },

  // 提交表单校验+本地存储
  submitForm() {
    const f = this.data.form;
    // 必填校验
    if (!f.name.trim()) {
      wx.showToast({ title: "请填写患者姓名", icon: "none" });
      return;
    }
    if (!f.age.trim()) {
      wx.showToast({ title: "请填写年龄", icon: "none" });
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(f.phone)) {
      wx.showToast({ title: "手机号格式错误", icon: "none" });
      return;
    }

    const app = getApp();
    // 从全局读取列表
    let list = app.globalData.userStorage.guardPatientList || [];
    
    if (this.data.editId === 0) {
      // 新增
      f.id = Date.now();
      list.push(f);
    } else {
      // 编辑覆盖
      const index = list.findIndex((i: PatientForm) => i.id === this.data.editId);
      if (index !== -1) {
        list[index] = f;
      }
    }
    
    // 更新全局
    app.globalData.userStorage.guardPatientList = list;
    app.saveUserData(); // 保存到缓存
    
    wx.showToast({ title: "保存成功" });
    wx.navigateBack();
  }
})