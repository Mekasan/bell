import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import { useDocumentTitle } from '../shared/hooks/use-document-title';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <Stack
      spacing={2}
      sx={{ alignItems: 'center', py: 8, textAlign: 'center' }}
    >
      <Typography variant="h4" component="h1">
        Page not found
      </Typography>
      <Typography color="text.secondary">
        The page you are looking for does not exist.
      </Typography>
      <Button component={Link} to="/" nativeButton={false} variant="contained">
        Back to products
      </Button>
    </Stack>
  );
}
