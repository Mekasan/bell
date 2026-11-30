import { useEffect, useState } from 'react';
import TextField from '@mui/material/TextField';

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

  // Follow external changes (e.g. "Clear filters") without touching what is being typed.
  if (committed !== value) {
    setCommitted(value);
    setDraft(value);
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
      sx={{ minWidth: { sm: 280 } }}
    />
  );
}
