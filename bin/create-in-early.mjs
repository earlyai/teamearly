// Creating a company in Early: Early has the company and its owner before anything is kept on this computer.
// Nothing here remembers how far an earlier run got. Every step first reads what Early has, so running the same
// command again after an interruption goes on from there, on any computer, and never makes a second company.
import { randomUUID } from 'node:crypto';
import { ownerIdFor } from './backend.mjs';
import { downloadLists } from './migrate-upload.mjs';
import { openFromEarly } from './migrate-open.mjs';
import { requireThat } from './store.mjs';

const TRIES = 3;
const plain = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';

/** Early's own call that creates the company. The assistant makes it, as only the user's sign-in may. */
export const createCall = ({ name, timeZone, oneMore, replacesCompanyId }) => {
  let tool = 'create_company';
  return { status: 'needs-early', call: { tool, arguments: { name, timeZone, startsInEarly: true, ...(replacesCompanyId ? { replacesCompanyId } : {}) } },
    next: 'Nothing is created yet. Make this call, then run the same command again with the id it returns as companyId' };
};

/** Whether Early has this company from the start and only its owner is still missing. */
export const unfinished = (company, people) => Boolean(company?.migratedAt) && !company.directSince && people.length === 0;
export const ownedBy = (company, account) => plain(company?.owner?.email) !== '' && plain(company.owner.email) === plain(account);

/**
 * Saves the owner in Early when that is still missing, then opens the company here. `ownerRecords(companyId, early)`
 * returns the owner's records as Early takes them; the other fields are those of openFromEarly.
 */
export async function finishInEarly({ companyId, name, account, ownerRecords, pluginVersion, post, wait = pause, ...opening }) {
  const read = async () => { const lists = await downloadLists(post, ['company', 'people']); return { early: lists.get('company'), people: lists.get('people') }; };
  const ownerId = ownerIdFor(companyId);
  let { early, people } = await read();
  requireThat(early?.id === companyId, 'This access is for another company; make the call again');
  requireThat(plain(early.name) === plain(name), 'In Early this company is called ' + early.name + ', so nothing was changed. Preview it with that name');
  requireThat(ownedBy(early, account), early.name + ' belongs to ' + (early.owner?.name ?? 'someone else') + ' in Early, so only they can finish creating it. Nothing was changed');
  requireThat(early.migratedAt, early.name + ' is not a company that works from Early, so it can\'t be created this way. Nothing was changed');
  if (unfinished(early, people)) {
    await saveOwner({ post, pluginVersion, records: ownerRecords(ownerId, early), wait });
    ({ early, people } = await read());
    // Something else saved there at the same moment, and it was not this owner.
    requireThat(people.length, early.name + ' changed in Early meanwhile, so it is not ready yet. Run the same command again: it goes on from here');
  }
  requireThat(people.some(person => person.person === ownerId), early.name + ' already has people in Early, so it was not created again. Open it with open-from-early');
  const opened = await openFromEarly({ ...opening, companyId, account, ownerId, userId: ownerId, post });
  // Another run opened it meanwhile: it is the same company.
  return { ...opened, owner: people.find(person => person.person === ownerId) };
}

/** All or nothing. When another run saved the owner first, this one is refused; the caller reads again either way. */
async function saveOwner({ post, pluginVersion, records, wait }) {
  const requestId = randomUUID();
  let reply;
  for (let tries = 1; !reply; tries += 1) {
    try { reply = await post('records', { mode: 'all', requestId, pluginVersion, records }, 'save the company\'s owner'); }
    catch (error) {
      if (error.status && error.status < 500) throw error;
      requireThat(tries < TRIES, 'Early did not answer, so the company is not ready yet. Run the same command again: it goes on from here and never makes a second company');
      await wait(tries);
    }
  }
  const wrong = reply.results?.find(item => item.status === 'invalid');
  requireThat(!wrong, 'Early did not accept the company\'s owner' + (wrong?.message ? ': ' + wrong.message.replace(/\.+$/, '') : '') + '. The company is not ready yet');
}
const pause = tries => new Promise(resolve => setTimeout(resolve, 400 * 3 ** (tries - 1)));
