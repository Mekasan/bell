import { useEffect, useState } from 'react';
import TextField from '@mui/material/TextField';
import { SEARCH_MAX_LENGTH } from '@catalog/shared';

const DEBOUNCE_MS = 300;

interface SearchFieldProps {
  /** The committed search (from the URL). */
  value: string;
  onChange: (search: string) => void;
}

/** Search input that reports the typed text only after the user stops typing. */
export function SearchField({ value, onChange }: SearchFieldProps) {
  const [draft, setDraft] = useState(value);
  const [committed, setCommitted] = useState(value);

  // Follow external changes (e.g. "Clear filters"). The user's own commit
  // trims the draft, so it must not overwrite what they typed (spaces included).
  if (committed !== value) {
    setCommitted(value);
    if (draft.trim() !== value) setDraft(value);
  }

  useEffect(() => {
    const search = draft.trim();
    if (search === value) return;
    const timer = setTimeout(() => onChange(search), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, value, onChange]);

  return (
    <TextField
      type="search"
      label="Search products"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      size="small"
      slotProps={{ htmlInput: { maxLength: SEARCH_MAX_LENGTH } }}
      sx={(theme) => ({
        [theme.breakpoints.up('sm')]: { minWidth: theme.spacing(35) },
      })}
    />
  );
}
