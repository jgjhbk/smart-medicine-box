/// <reference path="./types/index.d.ts" />

type GuardPatientData = {
  id: number;
  name: string;
  phone: string;
  relation: string;
  chronicDisease?: string;
  [key: string]: unknown;
};

type MedicineData = {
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

type TakeRecordData = {
  recordId: number;
  guardId: number;
  medId: number;
  date: string;
  planTime: string;
  finishTime?: string;
  status: "done" | "miss";
  name: string;
  dose: string;
  source?: "manual" | "device";
  deviceId?: string;
  slotIndex?: number;
};

type NotificationSettings = {
  medicine: boolean;
  miss: boolean;
  expiry: boolean;
  stock: boolean;
  fall: boolean;
  updatedAt?: string;
  medicineGrantedAt?: string;
  missGrantedAt?: string;
  expiryGrantedAt?: string;
  stockGrantedAt?: string;
  fallGrantedAt?: string;
};

interface IAppOption {
  globalData: {
    userInfo: {
      avatarUrl: string;
      nickName: string;
      openid: string;
      authMode?: string;
      gender?: string;
      birthday?: string;
      healthDesc?: string;
    };
    isLoginedFlag: boolean;
    isLogin: boolean;
    userStorage: {
      guardPatientList: GuardPatientData[];
      currentGuardId: number;
      medicineList: MedicineData[];
      takeRecordList: TakeRecordData[];
      takeCount: { total: number; finish: number };
      healthList: any[];
      notificationSettings: NotificationSettings;
    };
  };
  cloudSaveTimer: any;
  medicineReminderTimer: any;
  medicineReminderModalVisible: boolean;
  refreshLoginState(): void;
  setUserInfo(info: Partial<{ avatarUrl: string; nickName: string; openid: string }>): void;
  loginWithWechat(): Promise<{ migrated: boolean }>;
  loadUserData(openid: string): void;
  saveUserData(): void;
  persistLocalUserData(): void;
  loadUserDataFromCloud(): Promise<void>;
  saveUserDataToCloud(): Promise<void>;
  checkGuardianExist(): boolean;
  hasGuardian(): boolean;
  getCurrentGuardId(): number;
  getGuardianList(): GuardPatientData[];
  getCurrentMedicineList(): MedicineData[];
  startForegroundMedicineReminder(): void;
  stopForegroundMedicineReminder(): void;
  checkForegroundMedicineReminder(): void;
}
