import {doc, onSnapshot, setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {normalizeSeasonSettings, type SeasonSettings} from '../utils/seasonalThemes';

const ref = doc(accessDb, 'flowtaskSettings', 'seasonalThemes');

export function watchSeasonSettings(onChange: (settings: SeasonSettings) => void, onError: () => void) {
  return onSnapshot(ref, {includeMetadataChanges: true}, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    onChange(normalizeSeasonSettings(snapshot.data()?.periods));
  }, onError);
}

export function saveSeasonSettings(settings: SeasonSettings, uid: string) {
  return setDoc(ref, {periods: normalizeSeasonSettings(settings), updatedBy: uid});
}
