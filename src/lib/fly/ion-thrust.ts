/**
 * Sourced ion-propulsion thrust windows for the cruise (W8 shot 10): the /fly cruise draws a faint
 * blue xenon glow behind the craft only inside these, so a mission with no sourced windows draws
 * none. The glow is illustrative: an ion engine's exhaust is not seen against sunlit space.
 *
 * Phase-level: a pause of two days or more is a gap; shorter ones are not drawn (the weekly stops
 * for communication, Dawn's 1.2-day safe mode of 27 June 2011, its imaging pauses on the Vesta
 * approach). Left out on purpose: the checkout thrusting of October to December 2007, the
 * maintenance and test firings inside the 2008-09 coast, and thrusting in orbit at a target
 * (Vesta, Ceres), where the cruise shows the craft parked. Dates are UTC days, `to` exclusive;
 * JAXA's are the JST days it published, its last day inclusive turned into an exclusive `to`. A
 * phase dated only to the month, or whose stops can only be read off a plot, is left out.
 * Not drawn: BepiColombo (no as-flown arc table found; its electric propulsion ended on 15 June
 * 2026, ESA); SMART-1 (a scoping choice: the cruise plume does not run for a Moon mission, though
 * it spiralled out from Earth on its ion engine for about 13 months).
 * Dawn science-reviewed 2026-11-30; Hayabusa, Hayabusa2 and Psyche 2026-12-01.
 */
import { dateToSimDay } from '$lib/sim-day';

export interface ThrustWindow {
  from: string;
  to: string;
}

export const ION_THRUST: Readonly<Record<string, readonly ThrustWindow[]>> = {
  dawn: [
    // "Cruise thrusting leading to a Mars gravity assist began on December 17, 2007 and was
    // successfully concluded as planned on October 31, 2008." (Garner and Rayman, NTRS
    // 20150008927)
    { from: '2007-12-17', to: '2008-10-31' },
    // "Deterministic thrusting for heliocentric transfer to Vesta resumed on June 8, 2009." (same
    // paper), on through the Vesta capture of 16 July 2011 UTC (15 July PDT).
    { from: '2009-06-08', to: '2011-07-16' },
    // Vesta escape at about 11:26 p.m. PDT on 4 September 2012, 5 September UTC
    // (planetary.org/articles/20120906dawn-journal-back-interplanetary). Then a planned coast:
    // "From Nov. 11 to Dec. 9, Dawn will glide along in its orbit around the sun without modifying
    // it" (jpl.nasa.gov/blog/2013/10/for-dawn-a-time-to-thrust-and-a-time-to-coast). Then the
    // radiation-strike safe mode of 11-15 September 2014, "it had missed about 95 hours of
    // thrusting" (planetary.org/articles/20141002-dawn-journal-ion-thrusting-or-not). Then thrust
    // to the Ceres capture of 6 March 2015 (it went on thrusting after it, in orbit).
    { from: '2012-09-05', to: '2013-11-11' },
    { from: '2013-12-09', to: '2014-09-11' },
    { from: '2014-09-15', to: '2015-03-06' },
  ],
  // JAXA press kits. Hayabusa2_Press20180607e.pdf (slide 9): "IES Powered Navigation" 1-3 and the
  // maximum-thrust test before the Earth swing-by, and the three outbound phases (these ran at a
  // 55-69 % duty cycle with frequent short stops; a stop of 2 days or more inside them is not
  // excluded). Hayabusa_2_Press20200220_ver6a_en2.pdf: the 18-20 February 2020 trim. The first
  // return leg (3 December 2019 to February 2020) is left out: its thrust plot (slide 8) shows
  // multi-week stops whose days can only be read by eye. The second return leg ignited "on May 12,
  // 2020" (ISAS, 20200513_2nd) and "was nearly complete on August 28" (Hayabusa2_Press_20200902,
  // slide 6); its mid-September trim is dated only by search summaries, so left out.
  hayabusa2: [
    { from: '2015-03-03', to: '2015-03-22' },
    { from: '2015-05-12', to: '2015-05-14' },
    { from: '2015-06-02', to: '2015-06-07' },
    { from: '2015-09-01', to: '2015-09-03' },
    { from: '2016-03-22', to: '2016-05-22' },
    { from: '2016-11-22', to: '2017-04-27' },
    { from: '2018-01-10', to: '2018-06-04' },
    { from: '2020-02-18', to: '2020-02-21' },
    { from: '2020-05-12', to: '2020-08-29' },
  ],
  // The return's second leg only: "has been in a coast flight, but today we reignited the ion
  // engine" on 4 February 2009 (JAXA, 20090204_hayabusa_e), thruster D "autonomously stopped" on
  // 4 November 2009 (JAXA, 20091109_hayabusa_e), none of the other thrusters in use. Left out:
  // the earlier legs (dated only to the month) and the last, from the restart decided on 19
  // November 2009 to about March 2010 (its days not found).
  hayabusa1: [{ from: '2009-02-04', to: '2009-11-04' }],
  // From 28 September 2026: "began to use its propulsion system nearly continuously, pausing just
  // once each week" and "operating nearly 90% of the time from now until we reach the asteroid"
  // (NASA Psyche blog, 22 Oct 2026). As-flown to that post; past it, NASA's stated plan, to an
  // arrival given as August 2029 (capture late July). The earlier thrust (from May 2024,
  // intermittent) is not dated by phase.
  'psyche-mission': [{ from: '2026-09-28', to: '2029-08-01' }],
};

/** Whether the mission's ion engine was thrusting on this sim day (days from 2000-01-01). */
export function ionThrusting(missionId: string | undefined, simDay: number): boolean {
  const ws = missionId ? ION_THRUST[missionId] : undefined;
  if (!ws) return false;
  return ws.some((w) => {
    const a = dateToSimDay(w.from);
    const b = dateToSimDay(w.to);
    return a != null && b != null && simDay >= a && simDay < b;
  });
}
