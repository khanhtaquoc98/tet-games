'use client';

import { closeDialog, useApp } from '@/lib/store';
import { giveTour, personOf, removePerson } from '@/lib/tour';
import { Sheet } from '../ui';

export default function Member() {
  const { dialog } = useApp();
  const person = personOf(String(dialog?.arg));
  if (!person) return null;
  return (
    <Sheet title={person.name}>
      <div className="row">
        {!person.isBot && !person.away && <button type="button" className="btn" onClick={() => { closeDialog(); giveTour(person.id); }}>Giao làm chủ tour</button>}
        <button type="button" className="btn btn-red" onClick={() => { closeDialog(); removePerson(person.id); }}>Mời ra khỏi tour</button>
      </div>
    </Sheet>
  );
}
