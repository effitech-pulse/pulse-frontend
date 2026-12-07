import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import type {Dayjs} from 'dayjs';
import {operatingTimeKey} from './operatingReports';
dayjs.extend(utc);
/** Calendar values are display-only; untouched linked wire strings never pass through dayjs. */
export function operatingCalendarValue(raw:string):Dayjs|null {
    if (!raw) return null;
    try { operatingTimeKey(raw); return dayjs(raw).utcOffset(180); } catch { return null; }
}
export function operatingCalendarBoundary(value:Dayjs|null):string {
    return value ? `${value.format('YYYY-MM-DDTHH:mm')}:00.000000+03:00` : '';
}
/** Typed calendar text follows the same minute precision and Moscow wall-clock as a picked value. */
export function operatingCalendarText(text:string):string {
    if (!text) return '';
    const match=/^(\d{2})\.(\d{2})\.(\d{4}) ([0-2]\d):([0-5]\d)$/.exec(text);
    if (!match) throw new Error('Проверьте дату');
    const raw=`${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}:00.000000+03:00`;
    operatingTimeKey(raw);
    return raw;
}
