import api from "../../services/api";
import type { SimulationInput, SimulationResult } from "./types";

export async function compareScenarios(input: SimulationInput): Promise<SimulationResult> {
  return (await api.post<SimulationResult>("/simulator/compare", input)).data;
}
export async function fetchSimulatorFindings(): Promise<{finding_id: string; department_id: string; title: string}[]> {
  return (await api.get("/simulator/findings")).data;
}
export async function saveScenario(input: SimulationInput, findingId: string, scenario: string): Promise<{simulation_id: string; feasible: boolean}> {
  return (await api.post("/simulate", {...input, finding_id: findingId, scenario})).data;
}

