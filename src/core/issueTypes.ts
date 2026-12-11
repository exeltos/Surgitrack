/**
 * One list of report types everywhere (the card, Sterilization, the scan app, the automatic ones). Older reports were
 * written with other names for the same thing; they read as the common type.
 */
export const ISSUE_TYPES = ['Βλάβη', 'Φθορά', 'Έλλειψη', 'Απώλεια', 'Service', 'Άλλο'] as const;

/** The older names, as some screens wrote them, and the common type each one is. */
const OLDER_NAMES: Record<string, string> = {
  'Βλάβη / μη λειτουργικό': 'Βλάβη',
  Κατεστραμμένο: 'Βλάβη',
  'Βλάβη / Service': 'Service',
  'Έλλειψη σύνθεσης': 'Έλλειψη',
  'Άλλο πρόβλημα': 'Άλλο',
};

/** A report's type as the common list names it. */
export const issueType = (type: string) => OLDER_NAMES[type] ?? type;
