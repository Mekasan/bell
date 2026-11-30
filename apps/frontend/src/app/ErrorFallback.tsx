import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/** What the user sees when the app crashed while rendering. */
export function ErrorFallback() {
  return (
    <Stack spacing={2} role="alert" sx={{ alignItems: 'center', py: 8 }}>
      <Typography variant="h5" component="h1">
        Something went wrong
      </Typography>
      <Typography color="text.secondary">
        An unexpected error occurred. Reloading the page may help.
      </Typography>
      <Button variant="contained" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </Stack>
  );
}
