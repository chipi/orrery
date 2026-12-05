import * as m from '$lib/paraglide/messages';
import type { CrewMember, CrewRole } from '$types/mission';

const CREW_ROLE_LABEL: Record<CrewRole, () => string> = {
  commander: m.crew_role_commander,
  pilot: m.crew_role_pilot,
  'command-pilot': m.crew_role_command_pilot,
  'command-module-pilot': m.crew_role_command_module_pilot,
  'lunar-module-pilot': m.crew_role_lunar_module_pilot,
  'docking-module-pilot': m.crew_role_docking_module_pilot,
  'science-pilot': m.crew_role_science_pilot,
  'flight-engineer': m.crew_role_flight_engineer,
  'research-engineer': m.crew_role_research_engineer,
  physician: m.crew_role_physician,
  'mission-specialist': m.crew_role_mission_specialist,
  'payload-specialist': m.crew_role_payload_specialist,
  'medical-officer': m.crew_role_medical_officer,
  operator: m.crew_role_operator,
  engineer: m.crew_role_engineer,
  'joint-operations-commander': m.crew_role_joint_operations_commander,
  'station-commander': m.crew_role_station_commander,
  'station-flight-engineer': m.crew_role_station_flight_engineer,
};

export function crewRoleLabel(role: CrewRole): string {
  return CREW_ROLE_LABEL[role]();
}

/** The share card's crew line: surnames only, the card has little room (operator 2026-12-01). */
export function crewSurnames(crew: CrewMember[]): string {
  return crew.map((c) => c.surname).join(' · ');
}
