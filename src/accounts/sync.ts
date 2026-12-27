import { AccountProblem } from './problems'
import { contents, forAccount, mergeSaves, readSaveFile, TooNew, type SaveFile } from './saveFile'

// The account's side of saving: the functions in supabase/setup.sql.
export interface Copies {
  load(seen: number): Promise<{ rev: number | null; data: unknown }>
  store(save: SaveFile, seen: number, page: string): Promise<number | null> // null: another device saved first
}

// Brings this device and the account level, and answers with what both now have.
// `seen` is the copy this device last had, and `changed` is whether it has
// played on since. `pageFor` works out what the shared page shows.
export async function sync(account: Copies, mine: SaveFile, seen: number, changed: boolean, pageFor: (save: SaveFile) => string): Promise<{ save: SaveFile; rev: number }> {
  let save = mine
  for (let tries = 0; tries < 5; tries++) {
    const { rev, data } = await account.load(seen)
    if (data !== null) {
      let theirs: SaveFile
      try {
        theirs = readSaveFile(data)
      } catch (error) {
        throw error instanceof TooNew ? new AccountProblem('outdated') : error
      }
      save = mergeSaves(save, theirs)
      changed = contents(forAccount(save)) !== contents(theirs)
    }
    if (rev !== null && !changed) return { save, rev }
    const saved = await account.store(forAccount(save), rev ?? 0, pageFor(save))
    if (saved !== null) return { save, rev: saved }
    // Another device got in between: fetch what it saved, and go again.
    seen = rev ?? 0
    changed = true
  }
  throw new AccountProblem('unreachable')
}
