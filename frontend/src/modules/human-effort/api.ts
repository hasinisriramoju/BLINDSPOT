import api from "../../services/api";
import type { Department, DepartmentEffort } from "./types";

export async function getAllDepartmentEffort(): Promise<DepartmentEffort[]> {
  return (await api.get<DepartmentEffort[]>("/human-effort")).data;
}
export async function getDepartmentEffort(departmentId: string): Promise<DepartmentEffort> {
  return (await api.get<DepartmentEffort>(`/human-effort/${encodeURIComponent(departmentId)}`)).data;
}
export async function getDepartments(): Promise<Department[]> {
  return (await api.get<Department[]>("/departments")).data;
}

