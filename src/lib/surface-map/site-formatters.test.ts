import { describe, expect, it } from 'vitest';
import { arrivalLabel, missionContextFor } from './site-formatters';

describe('missionContextFor', () => {
  it('returns empty string when neither field is present', () => {
    expect(missionContextFor({})).toBe('');
  });

  it('returns just the mission type when landing_date is missing', () => {
    expect(missionContextFor({ mission_type: 'Apollo 11 crewed lander' })).toBe(
      'Apollo 11 crewed lander',
    );
  });

  it('returns just the landing date when mission_type is missing', () => {
    expect(missionContextFor({ landing_date: '1969-07-20' })).toBe('Landed 1969-07-20');
  });

  it('joins both fields with ·', () => {
    expect(
      missionContextFor({
        mission_type: 'Mars Science Laboratory rover',
        landing_date: '2012-08-06',
      }),
    ).toBe('Mars Science Laboratory rover · Landed 2012-08-06');
  });

  it('says Impact, not Landed, for a crashed mission', () => {
    expect(missionContextFor({ landing_date: '2019-09-06', status: 'CRASHED' })).toBe(
      'Impact 2019-09-06',
    );
    expect(missionContextFor({ landing_date: '2018-11-26', status: 'LOST' })).toBe(
      'Landed 2018-11-26',
    );
  });
});

describe('arrivalLabel', () => {
  it('picks the impact label for a crashed site', () => {
    expect(arrivalLabel({ landing_date: '2023-04-25', status: 'CRASHED' })).toBe(
      'Impact 2023-04-25',
    );
    expect(arrivalLabel({ landing_date: '1969-07-20', status: 'ENDED' })).toBe('Landed 1969-07-20');
    expect(arrivalLabel({ status: 'CRASHED' })).toBeUndefined();
  });
});
