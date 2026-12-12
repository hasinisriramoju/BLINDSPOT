import axios from "axios";

import type {
  SimulationInput,
  SimulationResult
} from "./types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000";

export async function compareScenarios(
  input: SimulationInput
): Promise<SimulationResult> {

  const response = await axios.post<SimulationResult>(
    `${API_BASE_URL}/api/simulator/compare`,
    input
  );

  return response.data;
}