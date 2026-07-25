import { API_BASE_URL } from "../config/api";

type ApiEnvelope<T> = { code: number; message: string; data: T };

function token() {
  return String(wx.getStorageSync("serverApiToken") || "");
}

function request<T>(options: WechatMiniprogram.RequestOption): Promise<T> {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      url: `${API_BASE_URL}${options.url}`,
      header: {
        "content-type": "application/json",
        ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
        ...(options.header || {})
      },
      success(result) {
        const body = result.data as ApiEnvelope<T>;
        if (result.statusCode >= 200 && result.statusCode < 300 && body && body.code === 0) {
          resolve(body.data);
          return;
        }
        if (result.statusCode === 401) wx.removeStorageSync("serverApiToken");
        reject(new Error(body && body.message ? body.message : `服务器请求失败（${result.statusCode}）`));
      },
      fail: reject
    });
  });
}

export function serverWechatLogin(): Promise<{ token: string; openid: string }> {
  return new Promise((resolve, reject) => {
    wx.login({
      success(loginResult) {
        if (!loginResult.code) return reject(new Error("微信登录未返回 code"));
        request<{ token: string; openid: string }>({
          url: "/api/v2/auth/wechat",
          method: "POST",
          data: { code: loginResult.code }
        }).then(result => {
          wx.setStorageSync("serverApiToken", result.token);
          resolve(result);
        }).catch(reject);
      },
      fail: reject
    });
  });
}

export function getServerUserData() {
  return request<{ userInfo: IAppOption["globalData"]["userInfo"]; userStorage: IAppOption["globalData"]["userStorage"] }>({
    url: "/api/v2/user-data",
    method: "GET"
  });
}

export function saveServerUserData(userInfo: IAppOption["globalData"]["userInfo"], userStorage: IAppOption["globalData"]["userStorage"]) {
  return request<{ saved: boolean }>({
    url: "/api/v2/user-data",
    method: "PUT",
    data: { userInfo, userStorage }
  });
}

export function uploadServerAvatar(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const userInfo = wx.getStorageSync("userInfo") as { openid?: string } | undefined;
    const userKey = (userInfo?.openid || `${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "");

    wx.cloud.uploadFile({
      cloudPath: `avatars/${userKey}/${Date.now()}.jpg`,
      filePath,
      success(result) {
        if (result.fileID) return resolve(result.fileID);
        reject(new Error("云存储未返回头像地址"));
      },
      fail(error) {
        reject(new Error(error.errMsg || "云存储头像上传失败"));
      }
    });
  });
}

export function getNotificationTemplates() {
  return request<Partial<Record<"medicine" | "miss" | "expiry" | "stock" | "fall", string>>>({
    url: "/api/v2/notifications/config",
    method: "GET"
  });
}

export function getNotificationStatus() {
  return request<{ lastSentAt: Partial<Record<"medicine" | "miss" | "expiry" | "stock" | "fall", number>> }>({
    url: "/api/v2/notifications/status",
    method: "GET"
  });
}
export function sendTestNotification(kind: "medicine" | "miss" | "expiry" | "stock" | "fall") {
  return request<{ sent: boolean }>({
    url: "/api/v2/notifications/test",
    method: "POST",
    data: { kind }
  });
}

export type DeviceSlot = {
  slotIndex: number;
  medicineId: number;
  medicineName: string;
};

export type DeviceBinding = {
  deviceId: string;
  guardId: number;
  slots: DeviceSlot[];
  enabled: boolean;
  updatedAt?: string;
};

export function getDeviceBindings() {
  return request<{ devices: DeviceBinding[] }>({
    url: "/api/v2/devices",
    method: "GET"
  });
}

export function bindDevice(data: { deviceId: string; guardId: number; slots: DeviceSlot[] }) {
  return request<{ bound: boolean; deviceId: string }>({
    url: "/api/v2/devices/bind",
    method: "POST",
    data
  });
}

export function unbindDevice(deviceId: string) {
  return request<{ unbound: boolean; deviceId: string }>({
    url: `/api/v2/devices/${encodeURIComponent(deviceId)}`,
    method: "DELETE"
  });
}

export type FamilyMember = {
  id: number;
  name: string;
  role: "viewer";
  joinedAt: string;
};

export type SharedDevice = {
  deviceId: string;
  ownerName: string;
  guardName: string;
};

export function createFamilyInvitation(deviceId: string) {
  return request<{ token: string; deviceId: string; expiresAt: string }>({
    url: "/api/v2/family/invitations",
    method: "POST",
    data: { deviceId }
  });
}

export function getFamilyInvitation(token: string) {
  return request<{ deviceId: string; ownerName: string; guardName: string; expiresAt: string }>({
    url: `/api/v2/family/invitations/${encodeURIComponent(token)}`,
    method: "GET"
  });
}

export function acceptFamilyInvitation(token: string) {
  return request<{ accepted: boolean; deviceId: string; ownerName: string; guardName: string }>({
    url: `/api/v2/family/invitations/${encodeURIComponent(token)}/accept`,
    method: "POST"
  });
}

export function getFamilyMembers(deviceId: string) {
  return request<{ members: FamilyMember[] }>({
    url: `/api/v2/family/members?deviceId=${encodeURIComponent(deviceId)}`,
    method: "GET"
  });
}

export function removeFamilyMember(memberId: number) {
  return request<{ removed: boolean }>({
    url: `/api/v2/family/members/${memberId}`,
    method: "DELETE"
  });
}

export function getSharedDevices() {
  return request<{ devices: SharedDevice[] }>({
    url: "/api/v2/family/shared-devices",
    method: "GET"
  });
}

export function getSharedDeviceData(deviceId: string) {
  return request<{
    guardian: GuardPatientData;
    medicines: MedicineData[];
    records: TakeRecordData[];
    health: Array<{ key?: string; label?: string; value?: string; unit?: string; updateDate?: string }>;
  }>({
    url: `/api/v2/family/shared-data?deviceId=${encodeURIComponent(deviceId)}`,
    method: "GET"
  });
}

export type AiChatHistoryItem = {
  role: "user" | "assistant";
  content: string;
};

export function chatWithAi(message: string, history: AiChatHistoryItem[]) {
  return request<{ reply: string }>({
    url: "/api/v2/ai/chat",
    method: "POST",
    data: { message, history: history.slice(-8) }
  });
}
