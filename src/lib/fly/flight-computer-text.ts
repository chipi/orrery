/**
 * The words the /fly HUD shows for each flight computer: its name and its one line of theory.
 * Shared by the HUD panel (desktop) and the compact tag (phones).
 */
import * as m from '$lib/paraglide/messages.js';
import type { FlightComputerId } from '$lib/fly/flight-computers';

export const FLIGHT_COMPUTER_NAME: Record<FlightComputerId, () => string> = {
  'pitch-table': m.fly_computer_name_pitch_table,
  'closed-loop': m.fly_computer_name_closed_loop,
  peg: m.fly_computer_name_peg,
  'entry-lift-up': m.fly_computer_name_entry_lift_up,
  'entry-range': m.fly_computer_name_entry_range,
  'cmc-constant-drag': m.fly_computer_name_cmc_constant_drag,
  'cmc-upcontrol': m.fly_computer_name_cmc_upcontrol,
  'cmc-kepler': m.fly_computer_name_cmc_kepler,
  'cmc-final': m.fly_computer_name_cmc_final,
  'orion-initial-roll': m.fly_computer_name_orion_initial_roll,
  'orion-energy-management': m.fly_computer_name_orion_energy_management,
  'orion-up-control': m.fly_computer_name_orion_up_control,
  'orion-ballistic': m.fly_computer_name_orion_ballistic,
  'orion-final': m.fly_computer_name_orion_final,
  'change-first-entry': m.fly_computer_name_change_first_entry,
  'change-coast': m.fly_computer_name_change_coast,
  'change-second-entry': m.fly_computer_name_change_second_entry,
  'landing-throttle': m.fly_computer_name_landing_throttle,
  predictor: m.fly_computer_name_predictor,
  ballistic: m.fly_computer_name_ballistic,
  parachutes: m.fly_computer_name_parachutes,
};

export const FLIGHT_COMPUTER_LINE: Record<FlightComputerId, () => string> = {
  'pitch-table': m.fly_computer_line_pitch_table,
  'closed-loop': m.fly_computer_line_closed_loop,
  peg: m.fly_computer_line_peg,
  'entry-lift-up': m.fly_computer_line_entry_lift_up,
  'entry-range': m.fly_computer_line_entry_range,
  'cmc-constant-drag': m.fly_computer_line_cmc_constant_drag,
  'cmc-upcontrol': m.fly_computer_line_cmc_upcontrol,
  'cmc-kepler': m.fly_computer_line_cmc_kepler,
  'cmc-final': m.fly_computer_line_cmc_final,
  'orion-initial-roll': m.fly_computer_line_orion_initial_roll,
  'orion-energy-management': m.fly_computer_line_orion_energy_management,
  'orion-up-control': m.fly_computer_line_orion_up_control,
  'orion-ballistic': m.fly_computer_line_orion_ballistic,
  'orion-final': m.fly_computer_line_orion_final,
  'change-first-entry': m.fly_computer_line_change_first_entry,
  'change-coast': m.fly_computer_line_change_coast,
  'change-second-entry': m.fly_computer_line_change_second_entry,
  'landing-throttle': m.fly_computer_line_landing_throttle,
  predictor: m.fly_computer_line_predictor,
  ballistic: m.fly_computer_line_ballistic,
  parachutes: m.fly_computer_line_parachutes,
};

/** The short names on the trace's legend: the computers that steer, without the family prefix. */
export const FLIGHT_COMPUTER_SHORT: Partial<Record<FlightComputerId, () => string>> = {
  'pitch-table': m.fly_computer_short_pitch_table,
  'closed-loop': m.fly_computer_short_closed_loop,
  peg: m.fly_computer_short_peg,
  'entry-lift-up': m.fly_computer_short_entry_lift_up,
  'entry-range': m.fly_computer_short_entry_range,
  'cmc-constant-drag': m.fly_computer_short_cmc_constant_drag,
  'cmc-upcontrol': m.fly_computer_short_cmc_upcontrol,
  'cmc-kepler': m.fly_computer_short_cmc_kepler,
  'cmc-final': m.fly_computer_short_cmc_final,
  'orion-initial-roll': m.fly_computer_short_orion_initial_roll,
  'orion-energy-management': m.fly_computer_short_orion_energy_management,
  'orion-up-control': m.fly_computer_short_orion_up_control,
  'orion-ballistic': m.fly_computer_short_orion_ballistic,
  'orion-final': m.fly_computer_short_orion_final,
  'change-first-entry': m.fly_computer_short_change_first_entry,
  'change-coast': m.fly_computer_short_change_coast,
  'change-second-entry': m.fly_computer_short_change_second_entry,
  predictor: m.fly_computer_short_predictor,
};
