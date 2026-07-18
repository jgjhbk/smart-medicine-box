// 监护对象数据类型
interface GuardPatient {
  id: number
  name: string
  phone: string
  chronicDisease: string  // 改为 chronicDisease，与存储一致
  // 详情页用到的扩展字段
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

Page({
  data: {
    guardList: [] as (GuardPatient & {isActive: boolean})[],
    showDelModal: false,
    delTargetId: 0,
    currentGuardId: 0
  },

  onLoad() {
    this.loadGuardData()
  },

  onShow() {
    this.loadGuardData()
  },

  // 读取本地缓存 + 同步全局
  loadGuardData() {
    const app = getApp();
    // 从全局读取账号专属监护列表
    const cache = app.globalData.userStorage.guardPatientList as GuardPatient[] || []
    
    // 读取全局持久化的选中监护ID
    const lastSelectId = app.globalData.userStorage.currentGuardId || 0;
    
    // 判断上次选中id是否还存在列表，不存在自动选第一条
    const existTarget = cache.find(item => item.id === lastSelectId);
    const initId = existTarget ? lastSelectId : (cache.length ? cache[0].id : 0);

    // 追加激活标记用于页面高亮
    const renderList = cache.map(item => ({
      ...item,
      isActive: item.id === initId
    }))

    this.setData({ 
      guardList: renderList,
      currentGuardId: initId
    })
    
    // 同步更新全局选中ID并持久存入账号缓存
    app.globalData.userStorage.currentGuardId = initId;
    app.saveUserData();
  },

  // 点击卡片切换选中监护
  selectGuard(e: any) {
    const app = getApp();
    const gid = Number(e.currentTarget.dataset.id);
    
    const originCache = app.globalData.userStorage.guardPatientList as GuardPatient[] || [];
    const renderList = originCache.map(item => ({
      ...item,
      isActive: item.id === gid
    }))
    
    this.setData({ 
      guardList: renderList,
      currentGuardId: gid 
    });
    
    // 更新全局并持久化
    app.globalData.userStorage.currentGuardId = gid;
    app.saveUserData();
  },

  // 打开删除弹窗
  delConfirm(e: any) {
    const delId = Number(e.currentTarget.dataset.id)
    this.setData({
      showDelModal: true,
      delTargetId: delId
    })
  },

  // 关闭删除弹窗
  closeModal() {
    this.setData({ showDelModal: false, delTargetId: 0 })
  },

  // 执行删除监护
  doDelete() {
    const app = getApp();
    // 过滤删除项，移除临时isActive字段再存储
    const list = this.data.guardList.slice().filter(item => item.id !== this.data.delTargetId)
    const saveList = list.map(({isActive, ...rest}) => rest);
    
    // 更新全局监护列表
    app.globalData.userStorage.guardPatientList = saveList;
    
    // 如果删除的是当前选中项，自动切换第一条
    if (this.data.currentGuardId === this.data.delTargetId) {
      const newId = saveList.length ? saveList[0].id : 0;
      app.globalData.userStorage.currentGuardId = newId;
    }
    
    // 持久化到账号独立存储
    app.saveUserData();
    
    // 刷新页面列表
    this.loadGuardData();
    this.setData({ showDelModal: false })
    wx.showToast({ title: "删除成功" })
  },

  // 跳转新增监护
  goAdd() {
    wx.navigateTo({ url: "/pages/patient-edit/patient-edit?id=0" })
  },

  // 跳转编辑监护
  goEdit(e: any) {
    const pid = Number(e.currentTarget.dataset.id)
    wx.navigateTo({ url: `/pages/patient-edit/patient-edit?id=${pid}` })
  },

  // 跳转监护详情页
  goDetail(e: any) {
    const pid = Number(e.currentTarget.dataset.id)
    wx.navigateTo({ url: `/pages/patient-detail/patient-detail?id=${pid}` })
  }
})
