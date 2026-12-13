import { useState } from 'react';
import { buildIcs, type CalendarEvent } from '../calendar/ics';
import { isIos, openIcs } from '../calendar/openIcs';
import { CalendarIcon } from './Icons';

/** «Legg i kalenderen»: hands the reminders to the phone's calendar as an .ics file. */
export function CalendarButton({
  events,
  fileName,
  label = 'Legg i kalenderen',
}: {
  events: CalendarEvent[];
  fileName: string;
  label?: string;
}) {
  const [opened, setOpened] = useState(false);
  if (events.length === 0) return null;

  function open() {
    openIcs(buildIcs(events), fileName);
    setOpened(true);
  }

  const count = events.length === 1 ? 'Påminnelsen' : `De ${events.length} påminnelsene`;
  return (
    <div className="calendar-button">
      <button type="button" className="btn btn--secondary" onClick={open}>
        <CalendarIcon />
        <span>{label}</span>
      </button>
      {opened && (
        <p className="small muted" role="status">
          {isIos()
            ? `Trykk «Vis» og så «Legg til alle». Fikk du ikke spørsmålet, trykk på nedlastingspilen i adressefeltet og åpne filen. ${count} får varsel kl. 09.`
            : `Åpne filen som ble lastet ned, og velg kalenderen din. ${count} får varsel kl. 09.`}
        </p>
      )}
    </div>
  );
}
