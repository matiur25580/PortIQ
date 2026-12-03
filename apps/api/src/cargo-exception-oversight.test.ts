import {describe,expect,it} from 'vitest';
import {cargoExceptionAgeDays,cargoExceptionStaleBefore,isStaleCargoException} from './cargo-exception-oversight.js';
describe('PortIQ M12 cargo exception oversight calculations',()=>{
 const now=new Date('2026-12-03T12:00:00.000Z');
 it('uses a fixed seven-day stale threshold',()=>expect(cargoExceptionStaleBefore(now).toISOString()).toBe('2026-11-26T12:00:00.000Z'));
 it('calculates whole-day age without negative values',()=>{expect(cargoExceptionAgeDays('2026-11-24T11:00:00.000Z',now)).toBe(9);expect(cargoExceptionAgeDays('2026-12-03T13:00:00.000Z',now)).toBe(0);});
 it('limits stale exposure to unresolved workflow states',()=>{expect(isStaleCargoException('submitted','2026-11-25T12:00:00.000Z',now)).toBe(true);expect(isStaleCargoException('rework_required','2026-11-25T12:00:00.000Z',now)).toBe(true);expect(isStaleCargoException('resolved','2026-11-25T12:00:00.000Z',now)).toBe(false);expect(isStaleCargoException('closed','2026-11-25T12:00:00.000Z',now)).toBe(false);});
});
