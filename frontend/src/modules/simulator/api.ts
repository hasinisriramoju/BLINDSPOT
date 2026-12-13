import api from "../../services/api";
import type {
  PersistedSimulation,
  SimulationInput,
  SimulationResult,
  VerifySimulationInput,
} from "./types";

export async function compareScenarios(
  input: SimulationInput
): Promise<SimulationResult> {
  return (await api.post<SimulationResult>("/simulator/compare", input)).data;
}

export async function fetchSimulatorFindings(
  departmentId?: string
): Promise<
  { finding_id: string; department_id: string; title: string; summary?: string }[]
> {
  return (
    await api.get("/simulator/findings", {
      params: departmentId ? { department_id: departmentId } : undefined,
    })
  ).data;
}

export async function saveScenario(
  input: SimulationInput,
  findingId: string,
  scenario: string
): Promise<PersistedSimulation> {
  return (
    await api.post<PersistedSimulation>("/simulate", {
      ...input,
      finding_id: findingId,
      scenario,
    })
  ).data;
}

export async function getPersistedSimulation(
  simulationId: string
): Promise<PersistedSimulation> {
  return (
    await api.get<PersistedSimulation>(
      `/simulations/${encodeURIComponent(simulationId)}`
    )
  ).data;
}

export async function verifyPersistedSimulation(
  simulationId: string,
  payload: VerifySimulationInput
): Promise<PersistedSimulation> {
  return (
    await api.post<PersistedSimulation>(
      `/simulations/${encodeURIComponent(simulationId)}/verify`,
      payload
    )
  ).data;
}
