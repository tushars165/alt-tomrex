/* eslint-disable @typescript-eslint/no-explicit-any */
import { post } from "./apiClient";

export interface AuthUser {
  ClientId: number; FirstName: string; LastName: string; CompanyId: number;
  FinancialsType: "R" | "C"; PhaseId: number; PhaseDesc: string;
  EnableAgendaRequests: "Y" | "N"; EnablePositiveIncidents: "Y" | "N"; IsTOMREXMessages: boolean;
}
export interface LoginResponse extends AuthUser { Success: boolean; Token: string; PasswordExpiration: boolean; Message?: string }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = Record<string, any> & { [k: string]: any };
const T = (path: string) => (body: Body = {}) => post<any>(`/TomAPI/${path}`, body);

/** Raw TOMREX endpoints. Response bodies are already unwrapped by the client. */
export const apiService = {
  login: (UserName: string, Password: string) => post<LoginResponse>("/AuthAPI/UserLogin", { UserName, Password }),
  staffLogin: (StaffToken: string) => post<LoginResponse>("/AuthAPI/StaffLogin", { StaffToken }),
  getCompliance: (ClientId: number) => post<{ ComplianceText?: string; ComplianceReminderDays?: number }>("/AuthAPI/GetCompliance", { ClientId }),
  recordCompliance: (ClientId: number) => post("/AuthAPI/RecordComplianceAgreement", { ClientId }),

  getNotifications: T("GetNotifications"),
  getTodaysAgendas: T("GetTodaysAgendas"),
  getAccountSummaries: T("GetAccountSummaries"),
  getCommunityAccountSummaries: T("GetCommunityAccountSummaries"),
  getClientTasks: T("GetClientTasks"),
  updateClientTask: T("UpdateClientTask"),
  getAnnouncementDetails: T("GetAnnouncementDetails"),
  getPositiveIncidents: T("GetPositiveIncidents"),
  getActiveSanctions: T("GetActiveSanctions"),
  getResourceLibraries: T("GetResourceLibraries"),
  downloadResourceLibrary: T("DownloadResourceLibrary"),

  getAgendaForDateRange: T("GetAgendaForDateRange"),
  getGlobalCodes: T("GetGlobalCodes"),
  getVehicleDetails: T("GetVehicleDetails"),
  getDriverDetails: T("GetDriverDetails"),
  getDestinations: T("GetDestinations"),
  insertModifyAgenda: T("InsertModifyAgenda"),

  getResidentAccounts: T("GetClientResidentFinancialAccounts"),
  getResidentAccountDetails: T("GetClientResidentFinancialAccountDetails"),
  getCommunityAccountDetails: T("GetClientCommunityFinancialAccountDetails"),
  getPaymentBalances: T("GetClientPaymentBalances"),
  getPaymentMethods: T("GetClientPaymentMethods"),
  addPaymentMethod: T("AddPaymentMethod"),
  updatePaymentMethod: T("UpdatePaymentMethod"),
  deletePaymentMethod: T("DeletePaymentMethod"),
  makePayment: T("MakePayment"),

  validateAndInsertLocation: (form: FormData) => post<any>("/TomAPI/ValidateAndInsertLocationDetails", form),
  getLocationDetails: T("GetclientLocationDetails"),

  getContracts: T("GetClientContracts"),
  getContractGoals: T("GetClientContractGoals"),
  getContractGoalActions: T("GetClientContractGoalActions"),
  getSurveys: T("GetKioskClientSurveys"),
  getSurveyFields: T("GetSurveyFieldDetails"),
  insertSurvey: T("InsertSurveyFormData"),
  getAssessments: T("GetKioskClientAssessments"),
  insertAssessment: T("InsertAssessmentsFormData"),
  getMessagingGroups: T("GetKioskMessagingGroups"),
  getMessages: T("GetKioskMessages"),
  sendMessage: T("InsertKioskMessagingClient"),
};

export function getAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem("AuthUser") ?? "null"); } catch { return null; }
}
export const clientId = () => getAuthUser()?.ClientId ?? 0;
