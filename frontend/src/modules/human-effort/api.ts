import axios from "axios";

import type {
  Department,
  DepartmentEffort
} from "./types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000";

export async function getAllDepartmentEffort():
  Promise<DepartmentEffort[]> {

  const response = await axios.get<DepartmentEffort[]>(
    `${API_BASE_URL}/api/human-effort`
  );

  return response.data;
}

export async function getDepartmentEffort(
  departmentId: string
): Promise<DepartmentEffort> {

  const response = await axios.get<DepartmentEffort>(
    `${API_BASE_URL}/api/human-effort/${departmentId}`
  );

  return response.data;
}

export async function getDepartments():
  Promise<Department[]> {

  const response = await axios.get<Department[]>(
    `${API_BASE_URL}/api/departments`
  );

  return response.data;
}