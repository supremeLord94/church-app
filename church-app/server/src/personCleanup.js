import Attendance from './models/Attendance.js';
import ClassRecord from './models/ClassRecord.js';
import Enrollment from './models/Enrollment.js';
import Gathering from './models/Gathering.js';
import Person from './models/Person.js';
import Settings from './models/Settings.js';
import User from './models/User.js';

/**
 * Remove every reference to a person (call it when the person is deleted).
 * Note: if the person was the Líder of a reunión, that reunión is left without a leader until someone is tagged.
 * Returns how many records were touched, for the activity log.
 */
export async function removePersonReferences(id) {
  const [att, enr, rec, gat, usr] = await Promise.all([
    Attendance.deleteMany({ person: id }),
    Enrollment.deleteMany({ person: id }),
    ClassRecord.deleteMany({ person: id }),
    Gathering.updateMany({ 'participants.person': id }, { $pull: { participants: { person: id } } }),
    User.updateMany({ person: id }, { $unset: { person: '' } }), // a leader login then shows "no vinculada a una ficha"
    Person.updateMany({ invitedBy: id }, { $unset: { invitedBy: '' } }),
    Person.updateMany({ 'relatives.person': id }, { $pull: { relatives: { person: id } } }),
    // the filter keeps $[] from failing when the settings have no section leaders
    Settings.updateOne({ key: 'main', 'sectionLeaders.people': id }, { $pull: { 'sectionLeaders.$[].people': id } }),
  ]);
  return { attendance: att.deletedCount, enrollments: enr.deletedCount, records: rec.deletedCount, gatherings: gat.modifiedCount, users: usr.modifiedCount };
}

// Startup sweep for people deleted before this cleanup existed. Safe to repeat.
// Does nothing when there are no people at all (e.g. the wrong database), so it can never wipe everything.
export async function cleanOrphanedReferences() {
  const known = new Set((await Person.distinct('_id')).map(String));
  if (!known.size) return;
  const lists = await Promise.all([
    Attendance.distinct('person'), Enrollment.distinct('person'), ClassRecord.distinct('person'),
    Gathering.distinct('participants.person'), User.distinct('person'),
    Person.distinct('invitedBy'), Person.distinct('relatives.person'), Settings.distinct('sectionLeaders.people'),
  ]);
  const orphans = new Set(lists.flat().filter(Boolean).map(String).filter((id) => !known.has(id)));
  for (const id of orphans) await removePersonReferences(id);
  if (orphans.size) console.log(`Referencias a personas borradas limpiadas: ${orphans.size}`);
}
